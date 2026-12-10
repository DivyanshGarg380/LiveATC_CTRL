import { AF, type XY } from "../data/airfield";
import { ARRIVALS, DEPARTURES, FLIGHTS, type Flight, type Sched } from "../data/mock";
import { aircraftProfile } from "../lib/aircraft";
import { dist, nearestNode, route } from "./graph";

const KT = 0.514444, NM = 1852;
const HEAVY = new Set(["B77W", "B77L", "B744", "B748", "A388", "A359", "A35K", "A333", "A332", "A339", "B788", "B789", "B78X", "B763"]);
const TRAFFIC: Record<string, number> = { LIGHT: 1.6, NORMAL: 1, BUSY: 0.65 };

export type Phase =
  | "AT_STAND" | "PUSH_REQ" | "PUSHBACK" | "TAXI_REQ" | "TAXI" | "HOLD_SHORT" | "LINEUP" | "LINED_UP" | "ROLL" | "AIRBORNE"
  | "FINAL" | "LANDING" | "VACATING" | "TAXI_IN_REQ" | "TAXI_IN" | "PARKED" | "GO_AROUND";

export type Ac = Flight & {
  phase: Phase; len: number; v: number;
  path: XY[]; cum: number[]; turn: number[]; s: number;
  hold: boolean; cleared: boolean; cto: boolean; said: boolean;
  standRef: string; standP: XY; reqAt: number; since: number;
  pd: number; pushed: number; d: number; along: number; holdP: XY | null;
  exit: { ref: string; p: XY; along: number } | null; exitWant: string;
};
export type Snap = { t: number; score: number; ac: Ac[] };
type Msg = { t: number; who: "PLT" | "SYS"; text: string };

// ---------- helpers ----------
const rad = Math.PI / 180;
const fwd = (h: number): XY => [Math.sin(h * rad), -Math.cos(h * rad)];
const hdgOf = (a: XY, b: XY) => (Math.atan2(b[0] - a[0], -(b[1] - a[1])) / rad + 360) % 360;
const angDiff = (a: number, b: number) => ((a - b + 540) % 360) - 180;
const turnTo = (h: number, t: number, r: number) => (h + Math.max(-r, Math.min(r, angDiff(t, h))) + 360) % 360;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mulberry = (a: number) => () => ((a = (a + 0x6d2b79f5) | 0), (((t) => ((t ^ (t >>> 14)) >>> 0) / 4294967296)(Math.imul(a ^ (a >>> 15), 1 | a) ^ (Math.imul(a ^ (a >>> 7), 61 | a) + a) ^ a)));
const trimEnd = (pts: XY[], m: number): XY[] => {
  const out = pts.slice();
  while (out.length > 2 && dist(out[out.length - 2], out[out.length - 1]) <= m) { m -= dist(out[out.length - 2], out[out.length - 1]); out.pop(); }
  const a = out[out.length - 2], b = out[out.length - 1], d = dist(a, b);
  if (d > m) out[out.length - 1] = [b[0] - ((b[0] - a[0]) / d) * m, b[1] - ((b[1] - a[1]) / d) * m];
  return out;
};

const ALIAS: Record<string, string> = {
  PUSHBACK: "PUSH", LINEUP: "LU", TAKEOFF: "CTO", LAND: "CTL", GOAROUND: "GA", VACATE: "VAC", STOP: "HOLD", CONTINUE: "CONT",
};

export class Sim {
  t = 0; speed = 1; paused = false; score = 10;
  ac = new Map<string, Ac>();
  onRadio: (who: "PLT" | "SYS", text: string) => void = () => {};
  rw: { name: string; thr: XY; u: XY; hdg: number; len: number; nrm: XY; hold: { p: XY; along: number }; exits: { ref: string; p: XY; along: number }[] };
  lock: string | null = null;
  private snap: Snap = { t: 0, score: 10, ac: [] };
  private subs = new Set<() => void>();
  private q: Msg[] = [];
  private nDep = 0; private nArr = 0; private lastDepRoll = -999; private lastDepWake = "M";
  private rnd: () => number; private mult: number;

  constructor(o: { rwy: string; traffic: string; seed?: number }) {
    this.rnd = mulberry(o.seed ?? 7); this.mult = TRAFFIC[o.traffic] ?? 1;
    const r = AF.runways.find((x) => x.ref === "09/27")!;
    const [p0, p1] = r.pts as XY[];
    const [W, E] = p0[0] < p1[0] ? [p0, p1] : [p1, p0];
    const name = o.rwy === "09" ? "09" : "27", thr = name === "09" ? W : E, end = name === "09" ? E : W;
    const len = dist(thr, end), u: XY = [(end[0] - thr[0]) / len, (end[1] - thr[1]) / len];
    let nrm: XY = [-u[1], u[0]]; if (nrm[1] > 0) nrm = [-nrm[0], -nrm[1]]; // points north (apron side)
    const along = (p: XY) => (p[0] - thr[0]) * u[0] + (p[1] - thr[1]) * u[1];
    const off = (p: XY) => (p[0] - thr[0]) * nrm[0] + (p[1] - thr[1]) * nrm[1];
    const hold = AF.holds.map((h) => ({ p: h.p, along: along(h.p), off: off(h.p) }))
      .filter((h) => h.off > 55 && h.off < 110 && h.along > 100 && h.along < 1500).sort((a, b) => a.along - b.along)[0];
    const exits = AF.exits.map((e) => ({ ...e, along: along(e.p), off: off(e.p) }))
      .filter((e) => e.off > 30 && e.off < 110 && e.along > 700 && e.along < len - 250).sort((a, b) => a.along - b.along);
    this.rw = { name, thr, u, hdg: hdgOf(thr, end), len, nrm, hold, exits };
  }

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  getSnapshot = () => this.snap;

  step(dtReal: number) {
    if (!this.paused) {
      let dt = Math.min(dtReal, 0.25) * this.speed;
      while (dt > 1e-9) { const h = Math.min(dt, 0.1); this.tick(h); dt -= h; }
    }
    this.snap = { t: this.t, score: this.score, ac: [...this.ac.values()].map((a) => ({ ...a })) };
    this.subs.forEach((f) => f());
  }

  // ---------- radio ----------
  private say(a: Ac, text: string, delay = 1.2) { this.q.push({ t: this.t + delay + this.rnd() * 1.6, who: "PLT", text: `${text}, ${a.callsign}` }); }
  private sys(text: string) { this.q.push({ t: this.t, who: "SYS", text }); }
  private no(a: Ac, why: string) { this.say(a, `unable, ${why}`); }
  private penalty(p: number, why: string) { this.score = Math.max(0, +(this.score - p).toFixed(1)); this.sys(`${why} (-${p.toFixed(1)})`); }

  // ---------- commands ----------
  command(raw: string) {
    const [cs, v0 = "", ...args] = raw.trim().toUpperCase().split(/\s+/);
    const a = this.ac.get(cs);
    if (!a) return this.sys(`NO AIRCRAFT ${cs}`);
    if (!v0) return this.sys(`${cs}: NO INSTRUCTION`);
    const verb = ALIAS[v0] ?? v0, r = this.rw;
    const nearestFinal = () => Math.min(99999, ...[...this.ac.values()].filter((b) => b.phase === "FINAL").map((b) => b.d));
    switch (verb) {
      case "PUSH":
        if (a.phase !== "PUSH_REQ" && a.phase !== "AT_STAND") return this.no(a, "not on stand");
        a.phase = "PUSHBACK"; a.pushed = 0; return this.say(a, "pushback approved, pushing back");
      case "TAXI": {
        const vi = args.indexOf("VIA"), via = vi >= 0 ? args.slice(vi + 1) : [], dest = (vi >= 0 ? args.slice(0, vi) : args)[0];
        if (a.kind === "DEP") {
          if (!["TAXI_REQ", "TAXI", "HOLD_SHORT"].includes(a.phase)) return this.no(a, "not ready for taxi");
          if (dest && /^\d\d$/.test(dest) && dest !== r.name) return this.no(a, `runway ${dest} not active`);
          const rt = route(nearestNode([a.x, a.y]), nearestNode(r.hold.p), via);
          if (!rt) return this.no(a, "no route");
          this.setPath(a, trimEnd([[a.x, a.y], ...rt], a.len / 2 + 8));
          a.phase = "TAXI"; a.hold = false; a.route = via.join(" "); a.holdP = rt[rt.length - 1];
          return this.say(a, `taxi runway ${r.name}${via.length ? " via " + via.join(" ") : ""}, hold short`);
        }
        if (!["TAXI_IN_REQ", "TAXI_IN"].includes(a.phase)) return this.no(a, "not clear of the runway");
        if (dest) { const s = this.spots().find((x) => x.ref === dest); if (s && !this.taken(s.ref)) { a.standRef = s.ref; a.standP = s.p; a.parking = s.ref; } }
        const rt = route(nearestNode([a.x, a.y]), nearestNode(a.standP), via);
        if (!rt) return this.no(a, "no route");
        const last = rt[rt.length - 1], h = hdgOf(last, a.standP), f = fwd(h);
        this.setPath(a, [[a.x, a.y], ...rt, [a.standP[0] - f[0] * a.len * 0.4, a.standP[1] - f[1] * a.len * 0.4]]);
        a.phase = "TAXI_IN"; a.hold = false; a.route = via.join(" ");
        return this.say(a, `taxi to stand ${a.standRef}${via.length ? " via " + via.join(" ") : ""}`);
      }
      case "HOLD": a.hold = true; return this.say(a, "holding position");
      case "CONT": a.hold = false; return this.say(a, "continuing");
      case "LU": {
        if (a.phase !== "HOLD_SHORT") return this.no(a, "not holding short");
        if (this.lock && this.lock !== a.callsign) return this.no(a, "runway occupied");
        if (nearestFinal() < 3000) return this.no(a, "traffic on short final");
        this.lock = a.callsign; this.enterRunway(a); return this.say(a, `line up and wait runway ${r.name}`);
      }
      case "CTO": {
        if (!["HOLD_SHORT", "LINEUP", "LINED_UP"].includes(a.phase)) return this.no(a, "not at the runway");
        if (nearestFinal() < 4500) return this.no(a, "traffic on short final");
        if (a.phase === "HOLD_SHORT") { if (this.lock) return this.no(a, "runway occupied"); this.lock = a.callsign; this.enterRunway(a); }
        a.cto = true; return this.say(a, `cleared for takeoff runway ${r.name}`);
      }
      case "CTL":
        if (a.phase !== "FINAL") return this.no(a, "not on final");
        if (a.d > 15000) return this.no(a, "too far, call on final");
        a.cleared = true; return this.say(a, `cleared to land runway ${r.name}`);
      case "GA":
        if (a.phase !== "FINAL") return this.no(a, "cannot go around now");
        return this.goAround(a, "as instructed", false);
      case "VAC":
        if (a.kind !== "ARR" || !["FINAL", "LANDING"].includes(a.phase)) return this.no(a, "not landing");
        a.exitWant = args[0] ?? ""; return this.say(a, `vacate ${a.exitWant || "next exit"}`);
      default: return this.sys(`UNKNOWN COMMAND ${v0}`);
    }
  }

  // ---------- spawning ----------
  private spots() { return [...AF.gates, ...AF.stands].filter((s) => s.ref); }
  private taken(ref: string) { return [...this.ac.values()].some((a) => a.standRef === ref && ["AT_STAND", "PUSH_REQ", "PUSHBACK", "PARKED", "TAXI_IN_REQ", "TAXI_IN"].includes(a.phase)); }
  private pick(spot: string) {
    const want = spot.replace(/^(STAND|GATE|BAY)\s+/, ""), all = this.spots();
    const busy = [...this.ac.values()].filter((a) => ["AT_STAND", "PUSH_REQ", "PUSHBACK", "PARKED", "TAXI_IN_REQ", "TAXI_IN"].includes(a.phase)).map((a) => a.standP);
    const ok = (s: { ref: string; p: XY }) => !this.taken(s.ref) && busy.every((p) => dist(p, s.p) > 45);
    return all.find((s) => s.ref === want && ok(s)) ?? all.find(ok) ?? null;
  }
  private sched(list: Sched[], n: number) {
    const s = list[n % list.length], c = Math.floor(n / list.length);
    let cs = c ? s.callsign.replace(/\d+$/, (d) => String((+d + c * 17) % 9000 + 100)) : s.callsign;
    while (this.ac.has(cs)) cs += "A";
    return { ...s, callsign: cs };
  }
  private base(s: Sched, kind: "DEP" | "ARR"): Ac {
    const sid = FLIGHTS.find((f) => f.callsign === s.callsign)?.sid;
    return {
      callsign: s.callsign, type: s.type, wake: HEAVY.has(s.type) ? "H" : "M", kind, status: "", parking: "", time: "", route: "", sid,
      rwy: this.rw.name, gs: 0, alt: 39, x: 0, y: 0, hdg: 0, phase: "AT_STAND", len: aircraftProfile(s.type)?.length ?? 38, v: 0,
      path: [], cum: [0], turn: [], s: 0, hold: false, cleared: false, cto: false, said: false, standRef: "", standP: [0, 0], reqAt: 0,
      since: this.t, pd: 0, pushed: 0, d: 0, along: 0, holdP: null, exit: null, exitWant: "",
    };
  }
  private spawn() {
    const m = this.mult;
    for (;;) { // departures start at their stand
      const n = this.nDep, at = n < 6 ? 0 : (n - 5) * 110 * m, req = n < 6 ? 12 + n * 60 * m : at + 15;
      if (this.t < at) break;
      const s = this.sched(DEPARTURES, n), sp = this.pick(s.spot);
      if (!sp) break;
      const a = this.base(s, "DEP"), node = nearestNode(sp.p), h = hdgOf(this.nodeP(node), sp.p), f = fwd(h);
      Object.assign(a, { standRef: sp.ref, standP: sp.p, parking: sp.ref, hdg: h, x: sp.p[0] - f[0] * a.len * 0.4, y: sp.p[1] - f[1] * a.len * 0.4, reqAt: req });
      a.pd = clamp(dist(sp.p, this.nodeP(node)) + 10, 20, 80);
      this.ac.set(a.callsign, a); this.nDep++;
    }
    for (;;) { // arrivals appear on final, 18 NM out
      const n = this.nArr, at = 6 + n * 150 * m;
      if (this.t < at) break;
      const s = this.sched(ARRIVALS, n), sp = this.pick(s.spot);
      const a = this.base(s, "ARR");
      Object.assign(a, { phase: "FINAL", d: 33000, hdg: this.rw.hdg, standRef: sp?.ref ?? "", standP: sp?.p ?? [0, 0], parking: sp?.ref ?? "" });
      this.ac.set(a.callsign, a); this.nArr++;
      this.say(a, `${s.from} inbound, 18 miles final runway ${this.rw.name}`, 0);
    }
  }
  private nodeP(i: number): XY { return route(i, i)![0]; }

  // ---------- movement ----------
  private setPath(a: Ac, pts: XY[]) {
    a.path = pts; a.cum = [0]; a.turn = [0]; a.s = 0;
    for (let i = 1; i < pts.length; i++) {
      a.cum.push(a.cum[i - 1] + dist(pts[i - 1], pts[i]));
      a.turn.push(i < pts.length - 1 ? Math.abs(angDiff(hdgOf(pts[i], pts[i + 1]), hdgOf(pts[i - 1], pts[i]))) : 0);
    }
  }
  private at(a: Ac, s: number): [XY, number] {
    const c = a.cum; let i = 1; while (i < c.length - 1 && c[i] < s) i++;
    const p0 = a.path[i - 1], p1 = a.path[i], t = clamp((s - c[i - 1]) / (c[i] - c[i - 1] || 1), 0, 1);
    return [[p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t], hdgOf(p0, p1)];
  }
  private lead(a: Ac) {
    const f = fwd(a.hdg); let cap = 99;
    for (const b of this.ac.values()) {
      if (b === a || b.alt > 100 || ["AT_STAND", "PUSH_REQ", "PARKED", "FINAL"].includes(b.phase)) continue;
      const dx = b.x - a.x, dy = b.y - a.y, al = dx * f[0] + dy * f[1], lat = Math.abs(dx * f[1] - dy * f[0]);
      const gap = al - (a.len + b.len) / 2 - 15;
      if (al > 0 && lat < 22 && gap < 150) cap = Math.min(cap, gap <= 0 ? 0 : Math.sqrt(2 * 1.2 * gap));
    }
    return cap;
  }
  /** follows a.path with a speed profile; true once the end is reached */
  private ground(a: Ac, dt: number, top: number): boolean {
    const tot = a.cum[a.cum.length - 1], rem = tot - a.s;
    if (a.path.length < 2 || rem < 0.8) { a.v = 0; a.gs = 0; return true; }
    const hLook = this.at(a, Math.min(tot, a.s + 12))[1];
    let vmax = a.hold ? 0 : top * Math.max(0, 1 - Math.abs(angDiff(hLook, a.hdg)) / 75);
    for (let i = 1; i < a.cum.length - 1; i++) {
      const d = a.cum[i] - a.s; if (d < 0) continue; if (d > 160) break;
      if (a.turn[i] > 20) vmax = Math.min(vmax, Math.sqrt(3.5 * 3.5 + 2 * 1.2 * d));
    }
    vmax = Math.min(vmax, Math.sqrt(2 * 1.2 * Math.max(0, rem - 0.6)), this.lead(a));
    a.v += clamp(vmax - a.v, -2.2 * dt, 0.9 * dt);
    a.s = Math.min(tot, a.s + a.v * dt);
    const p = this.at(a, a.s)[0]; a.x = p[0]; a.y = p[1];
    a.hdg = turnTo(a.hdg, hLook, (a.v < 1.5 ? 28 : 12) * dt); a.gs = a.v / KT;
    return false;
  }
  private enterRunway(a: Ac) {
    const r = this.rw, hp = a.holdP ?? r.hold.p;
    const al = clamp((hp[0] - r.thr[0]) * r.u[0] + (hp[1] - r.thr[1]) * r.u[1], 0, r.len);
    const foot: XY = [r.thr[0] + r.u[0] * al, r.thr[1] + r.u[1] * al];
    this.setPath(a, [[a.x, a.y], hp, foot]); a.phase = "LINEUP"; a.hold = false; a.said = false; a.along = al;
  }
  private goAround(a: Ac, why: string, penal = true) {
    a.phase = "GO_AROUND"; a.since = this.t; a.cleared = false; a.cto = false;
    this.say(a, `going around, ${why}`, 0.3);
    if (penal) this.penalty(0.3, `GO-AROUND ${a.callsign}: ${why.toUpperCase()}`);
  }
  private pickExit(a: Ac) {
    const ex = this.rw.exits, need = 300 + (HEAVY.has(a.type) ? 1250 : 1050);
    const want = a.exitWant && ex.find((e) => e.ref === a.exitWant && e.along > a.along + 650);
    return want || ex.find((e) => e.along >= need) || ex[ex.length - 1];
  }

  private tick(dt: number) {
    this.t += dt; this.spawn();
    const r = this.rw;
    for (const a of [...this.ac.values()]) {
      const pos = (): XY => [r.thr[0] + r.u[0] * a.along, r.thr[1] + r.u[1] * a.along];
      switch (a.phase) {
        case "AT_STAND": if (this.t >= a.reqAt) { a.phase = "PUSH_REQ"; this.say(a, `stand ${a.standRef}, request pushback`, 0); } break;
        case "PUSHBACK": {
          const f = fwd(a.hdg), st = Math.min(1.4 * dt, a.pd - a.pushed);
          a.x -= f[0] * st; a.y -= f[1] * st; a.pushed += st; a.v = 1.4; a.gs = 1.4 / KT;
          if (a.pushed >= a.pd - 1e-6) { a.phase = "TAXI_REQ"; a.v = 0; a.gs = 0; this.say(a, "pushback complete, request taxi", 0.5); }
          break;
        }
        case "TAXI": if (this.ground(a, dt, 10)) { a.phase = "HOLD_SHORT"; this.say(a, `holding short runway ${r.name}`, 0.5); } break;
        case "LINEUP": if (this.ground(a, dt, 6)) a.phase = "LINED_UP"; break;
        case "LINED_UP": {
          a.hdg = turnTo(a.hdg, r.hdg, 25 * dt);
          if (Math.abs(angDiff(a.hdg, r.hdg)) < 1.5) {
            if (!a.said) { a.said = true; this.say(a, `lined up and waiting runway ${r.name}`, 0.4); }
            if (a.cto) { a.phase = "ROLL"; a.v = 0; a.since = this.t; const gap = this.t - this.lastDepRoll, need = this.lastDepWake === "H" ? 120 : 60;
              if (gap < need) this.penalty(0.2, `WAKE SEPARATION ${a.callsign}: ${Math.round(gap)}s < ${need}s`);
              this.lastDepRoll = this.t; this.lastDepWake = a.wake; this.say(a, `rolling runway ${r.name}`, 0.3); }
          }
          break;
        }
        case "ROLL": {
          a.v += 1.5 * dt; a.along += a.v * dt; const p = pos(); a.x = p[0]; a.y = p[1]; a.hdg = r.hdg; a.gs = a.v / KT;
          if (a.v >= (HEAVY.has(a.type) ? 160 : 146) * KT) { a.phase = "AIRBORNE"; a.alt = 60; }
          break;
        }
        case "AIRBORNE": {
          if (this.lock === a.callsign && a.alt > 120) this.lock = null;
          a.v = Math.min(190 * KT, a.v + 1.2 * dt); a.alt += 41 * dt; a.gs = a.v / KT;
          const f = fwd(a.hdg); a.x += f[0] * a.v * dt; a.y += f[1] * a.v * dt;
          if (Math.hypot(a.x, a.y) > 30000) this.ac.delete(a.callsign);
          break;
        }
        case "FINAL": {
          const nm = a.d / NM, vapp = HEAVY.has(a.type) ? 150 : 138;
          a.gs = nm > 14 ? 200 : nm > 4 ? vapp + ((nm - 4) * (200 - vapp)) / 10 : vapp; a.v = a.gs * KT;
          a.d -= a.v * dt; a.alt = 39 + clamp(a.d, 0, 32000) * 0.172; a.hdg = r.hdg;
          a.x = r.thr[0] - r.u[0] * a.d; a.y = r.thr[1] - r.u[1] * a.d;
          if (a.d < 1500 && !a.cleared) this.goAround(a, "no landing clearance");
          else if (a.d < 1200 && this.lock && this.lock !== a.callsign) this.goAround(a, "runway occupied");
          else if (a.d <= -300) {
            this.lock = a.callsign; a.phase = "LANDING"; a.along = 300; a.alt = 39; a.exit = this.pickExit(a);
          }
          break;
        }
        case "LANDING": {
          a.v = Math.max(14, a.v - (HEAVY.has(a.type) ? 2.2 : 2.5) * dt); a.along += a.v * dt;
          const p = pos(); a.x = p[0]; a.y = p[1]; a.gs = a.v / KT;
          if (!a.exit || (a.exitWant && a.exit.ref !== a.exitWant)) a.exit = this.pickExit(a);
          const ex = a.exit;
          if (ex && a.along >= ex.along - 6) {
            const stub = nearestNode(ex.p);
            this.setPath(a, [[a.x, a.y], ex.p, this.nodeP(stub)]); a.s = 0; a.phase = "VACATING";
          } else if (ex && a.along > ex.along + 30) a.exit = r.exits.find((e) => e.along > a.along + 200) ?? ex;
          break;
        }
        case "VACATING": {
          const done = this.ground(a, dt, 8);
          const lat = Math.abs((a.x - r.thr[0]) * r.nrm[0] + (a.y - r.thr[1]) * r.nrm[1]);
          if (lat > 60 && this.lock === a.callsign) { this.lock = null; this.say(a, `runway ${r.name} vacated`, 0.5); }
          if (done) { if (this.lock === a.callsign) this.lock = null; a.phase = "TAXI_IN_REQ"; this.say(a, "request taxi to stand", 1); }
          break;
        }
        case "TAXI_IN": if (this.ground(a, dt, 10)) { a.phase = "PARKED"; a.since = this.t; a.hdg = hdgOf(a.path[a.path.length - 2], a.standP); this.say(a, "on stand, thank you", 0.5); } break;
        case "PARKED": if (this.t - a.since > 150) this.ac.delete(a.callsign); break;
        case "GO_AROUND": {
          a.v = 150 * KT; a.gs = 150; a.alt += 25 * dt; a.d -= a.v * dt;
          a.x = r.thr[0] - r.u[0] * a.d; a.y = r.thr[1] - r.u[1] * a.d;
          if (this.t - a.since > 75) { a.phase = "FINAL"; a.d = 20000; this.say(a, "re-sequenced, rejoining final", 0.5); }
          break;
        }
      }
      a.status = STATUS[a.phase](a);
    }
    while (this.q.length && this.q.some((m) => m.t <= this.t)) {
      const i = this.q.findIndex((m) => m.t <= this.t), m = this.q.splice(i, 1)[0];
      this.onRadio(m.who, m.text);
    }
  }
}

const STATUS: Record<Phase, (a: Ac) => string> = {
  AT_STAND: () => "AT STAND", PUSH_REQ: () => "AT STAND", PUSHBACK: () => "PUSHBACK", TAXI_REQ: () => "PUSHBACK",
  TAXI: () => "TAXI", TAXI_IN: () => "TAXI", HOLD_SHORT: () => "HOLDING", LINEUP: () => "LINE UP", LINED_UP: () => "LINE UP",
  ROLL: () => "TAKEOFF", AIRBORNE: () => "AIRBORNE", FINAL: () => "FINAL", GO_AROUND: () => "GO AROUND", LANDING: () => "LANDED",
  VACATING: () => "VACATING", TAXI_IN_REQ: () => "LANDED", PARKED: () => "ARRIVED",
};