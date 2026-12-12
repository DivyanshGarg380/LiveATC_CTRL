import { AF, ORIGIN, standHdg, type XY } from "../data/airfield";
import { BBB, FIXES } from "../data/radar";
import { ARRIVALS, DEPARTURES, FLIGHTS, type Flight, type Sched } from "../data/mock";
import { aircraftProfile } from "../lib/aircraft";
import { comp, type Wx } from "../data/weather";
import { dist, graphRefs, nearestNode, nodes, route } from "./graph";

const KT = 0.514444, NM = 1852;
const HEAVY = new Set(["B77W", "B77L", "B744", "B748", "A388", "A359", "A35K", "A333", "A332", "A339", "B788", "B789", "B78X", "B763"]);
/**
 * Traffic presets. Every number here is something you can see in the game:
 *  initDep  departures already sitting on stands when the session starts
 *  reqGap   seconds between the pushback requests of those first departures
 *  depGap   average seconds between new departures after that
 *  arrFirst when the first arrival appears (seconds)
 *  arrGap   average seconds between arrivals
 * NORMAL is the old behaviour; LIGHT is about half of it, BUSY about 1.6x.
 */
const TRAFFIC: Record<string, { initDep: number; reqGap: number; depGap: number; arrFirst: number; arrGap: number }> = {
  LIGHT:  { initDep: 2, reqGap: 110, depGap: 240, arrFirst: 25, arrGap: 320 },
  NORMAL: { initDep: 6, reqGap: 60,  depGap: 110, arrFirst: 6,  arrGap: 150 },
  BUSY:   { initDep: 8, reqGap: 35,  depGap: 70,  arrFirst: 6,  arrGap: 100 },
};
const TAXI_OUT = 360, ARR_NOMINAL = 385;
const GA_INT = 17000; // m from the threshold where a missed approach rejoins the final
const GRIP: Record<string, number> = { DRY: 1, DAMP: 0.9, WET: 0.75, "WET / STANDING WATER": 0.6 };

export type Phase =
  | "AT_STAND" | "PUSH_REQ" | "PUSHBACK" | "TAXI_REQ" | "TAXI" | "HOLD_SHORT" | "LINEUP" | "LINED_UP" | "ROLL" | "AIRBORNE"
  | "FINAL" | "LANDING" | "VACATING" | "TAXI_IN_REQ" | "TAXI_IN" | "PARKED" | "GO_AROUND";

export type Ac = Flight & {
  phase: Phase; len: number; span: number; v: number; ours: boolean; dest: string;
  path: XY[]; cum: number[]; turn: number[]; s: number;
  hold: boolean; cleared: boolean; cto: boolean; lu: boolean; said: boolean; pen: number; warned: boolean;
  lat: number; holdAlong: number; wps: XY[]; wi: number; tgtAlt: number; stuck: number; gw: string; gu: number;
  standRef: string; standP: XY; standH: number; reqAt: number; since: number;
  pd: number; pushed: number; d: number; along: number; holdP: XY | null;
  exit: { ref: string; p: XY; along: number } | null; exitWant: string;
};

export type Stats = { dep: number; arr: number; ga: number };
export type Board = { dep: Sched[]; arr: Sched[] };
export type Snap = { t: number; score: number; ac: Ac[]; done: boolean; stats: Stats; board: Board };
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

const dot = (a: XY, b: XY) => a[0] * b[0] + a[1] * b[1];
const dedupe = (pts: XY[]) => pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > 1);
const spanOf = (t: string) => aircraftProfile(t)?.span ?? 36;
/** radar NM (relative to BBB) -> tower-view metres */
const nmToM = (x: number, y: number): XY => {
  const lat = BBB.lat + y / 60, lon = BBB.lon + x / (60 * Math.cos(BBB.lat * rad));
  return [(lon - ORIGIN.lon) * 111320 * Math.cos(ORIGIN.lat * rad), -(lat - ORIGIN.lat) * 110540];
};
type Hold = { ref: string; p: XY; along: number };
const GROUND_PH: Phase[] = ["LINEUP", "LINED_UP", "ROLL", "LANDING", "VACATING", "TAXI", "TAXI_IN", "HOLD_SHORT"];

/** natural phrasing -> verb (matched at the start of the instruction, so "LINE UP AND WAIT RWY 27" works like "LU") */
const PHRASES: [RegExp, string][] = [
  [/^(LINE ?UP( AND| &| N)? WAIT|LINE ?UP|LUAW)\b/, "LU"],
  [/^(CLEARED (FOR |TO )?(IMMEDIATE )?TAKE ?OFF|TAKE ?OFF|CTO)\b/, "CTO"],
  [/^(CLEARED (TO )?LAND(ING)?|LAND|CTL)\b/, "CTL"],
  [/^(GO ?AROUND|GA)\b/, "GA"],
  [/^(PUSH ?BACK( APPROVED)?|PUSH)\b/, "PUSH"],
  [/^(HOLD POSITION|HOLD|STOP)\b/, "HOLD"],
  [/^(CONTINUE( TAXI)?|CONT)\b/, "CONT"],
  [/^(VACATE|EXIT)\b/, "VAC"],
];
const ALIAS: Record<string, string> = {
  PUSHBACK: "PUSH", LINEUP: "LU", TAKEOFF: "CTO", LAND: "CTL", GOAROUND: "GA", VACATE: "VAC", STOP: "HOLD", CONTINUE: "CONT",
};

export class Sim {
  t = 0; speed = 1; paused = false; score = 10;
  done = false; stats: Stats = { dep: 0, arr: 0, ga: 0 }; 
  ac = new Map<string, Ac>();
  onRadio: (who: "PLT" | "SYS", text: string) => void = () => {};
  rw: { name: string; thr: XY; u: XY; left: XY; hdg: number; len: number; nrm: XY; hold: Hold; holds: Hold[]; exits: { ref: string; p: XY; along: number }[] };
  private snap: Snap = { t: 0, score: 10, ac: [], done: false, stats: { dep: 0, arr: 0, ga: 0 }, board: { dep: [], arr: [] } };
  private dur: number; // session length in seconds, 0 = free play
  private subs = new Set<() => void>();
  private q: Msg[] = [];
  private nDep = 0; private nArr = 0; private lastDepRoll = -999; private lastDepWake = "M";
  private rnd: () => number; private cfg: (typeof TRAFFIC)[string];
  private grip: number; private taxiF: number; private head: number; private lvp: boolean; private rain: number; private dly: number;
  private nextDep: number; private nextArr: number; private wxGo = new Map<string, string>(); // callsign -> go-around reason
  private clock0: number; // UTC seconds-of-day when the session started (schedule board clock)
  private dRec = new Map<string, { s: Sched; sobt: number; ob?: number; off?: number }>(); // departure: scheduled / actual off-block, airborne
  private aRec = new Map<string, { s: Sched; eta0: number; land?: number }>();            

  constructor(o: { rwy: string; traffic: string; wx: Wx; duration?: number; seed?: number }) {
    this.dur = (o.duration ?? 0) * 60;
    { const n = new Date(); this.clock0 = n.getUTCHours() * 3600 + n.getUTCMinutes() * 60 + n.getUTCSeconds(); }
    this.rnd = mulberry(o.seed ?? 7); this.cfg = TRAFFIC[o.traffic] ?? TRAFFIC.NORMAL;
    this.nextDep = this.cfg.depGap; this.nextArr = this.cfg.arrFirst;
    // weather -> sim: braking, taxi speed, low-visibility spacing, wind component on the runway
    const w = o.wx;
    this.grip = GRIP[w.rwy] ?? 1;
    this.taxiF = Math.min(w.vis < 600 ? 0.6 : w.vis < 1600 ? 0.8 : 1, w.rain >= 20 ? 0.85 : 1);
    this.lvp = w.vis < 600; this.rain = w.rain;
    this.dly = this.lvp ? 150 : w.rain >= 20 ? 110 : w.rain > 0 ? 50 : 0; // typical weather delay per flight (s): ramp/handling, approach holding
    const r = AF.runways.find((x) => x.ref === "09/27")!;
    const [p0, p1] = r.pts as XY[];
    const [W, E] = p0[0] < p1[0] ? [p0, p1] : [p1, p0];
    const name = o.rwy === "09" ? "09" : "27", thr = name === "09" ? W : E, end = name === "09" ? E : W;
    const len = dist(thr, end), u: XY = [(end[0] - thr[0]) / len, (end[1] - thr[1]) / len];
    let nrm: XY = [-u[1], u[0]]; if (nrm[1] > 0) nrm = [-nrm[0], -nrm[1]]; // points north (apron side)
    const along = (p: XY) => (p[0] - thr[0]) * u[0] + (p[1] - thr[1]) * u[1];
    const off = (p: XY) => (p[0] - thr[0]) * nrm[0] + (p[1] - thr[1]) * nrm[1];
    // every holding bar takes the chart name (N1 ... N10) of the exit stub it sits on
    const refOf = (p: XY) => { let ref = "", bd = 130; for (const e of AF.exits) { const d = dist(p, e.p); if (d < bd) { bd = d; ref = e.ref; } } return ref; };
    const holds: Hold[] = AF.holds.map((h) => ({ p: h.p, along: along(h.p), off: off(h.p), ref: refOf(h.p) }))
      .filter((h) => h.off > 55 && h.off < 110 && h.along > -150 && h.along < len - 900 && h.ref).sort((a, b) => a.along - b.along);
    const exits = AF.exits.map((e) => ({ ...e, along: along(e.p), off: off(e.p) }))
      .filter((e) => e.off > 30 && e.off < 110 && e.along > 700 && e.along < len - 250).sort((a, b) => a.along - b.along);
    this.rw = { name, thr, u, left: [u[1], -u[0]], hdg: hdgOf(thr, end), len, nrm, hold: holds[0], holds, exits };
    this.head = comp({ ...w, spd: w.spd + (w.gust ? (w.gust - w.spd) / 2 : 0) }, this.rw.hdg).head; // + = headwind (kt)
    this.sys(`SESSION ${w.name} / ${o.traffic} TRAFFIC. RWY ${name} ${w.rwy}. VIS ${w.vis >= 9999 ? "10 KM+" : w.vis + " M"}${this.lvp ? ". LOW VISIBILITY PROCEDURES" : ""}`);
  }

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  getSnapshot = () => this.snap;

  step(dtReal: number) {
    if (!this.paused && !this.done) {
      let dt = Math.min(dtReal, 0.25) * this.speed;
      while (dt > 1e-9) { const h = Math.min(dt, 0.1); this.tick(h); dt -= h; }
      if (this.dur && this.t >= this.dur) { this.t = this.dur; this.done = true; }
    }
    this.snap = { t: this.t, score: this.score, ac: [...this.ac.values()].map((a) => ({ ...a, alt: Math.round(a.alt), gs: Math.round(a.gs) })), done: this.done, stats: { ...this.stats }, board: this.board() };
    this.subs.forEach((f) => f());
  }

  // ---------- radio ----------
  private say(a: Ac, text: string, delay = 1.2) { this.q.push({ t: this.t + delay + this.rnd() * 1.6, who: "PLT", text: `${text}, ${a.callsign}` }); }
  private sys(text: string) { this.q.push({ t: this.t, who: "SYS", text }); }
  private no(a: Ac, why: string) { this.say(a, `unable, ${why}`); }
  private penalty(p: number, why: string) { this.score = Math.max(0, +(this.score - p).toFixed(1)); this.sys(`${why} (-${p.toFixed(1)})`); }

  // ---------- runway state is geometric: keeping it clear is the controller's job ----------
  private strip(b: { x: number; y: number }, m = 45) {
    const r = this.rw, dx = b.x - r.thr[0], dy = b.y - r.thr[1], al = dx * r.u[0] + dy * r.u[1], la = Math.abs(dx * r.nrm[0] + dy * r.nrm[1]);
    return al > -60 && al < r.len + 60 && la < m;
  }
  private busy(except: Ac) { return [...this.ac.values()].some((b) => b !== except && GROUND_PH.includes(b.phase) && this.strip(b)); }
  /** is another aircraft on the strip between `lo` and `hi` metres from the threshold? (position matters: a landing aircraft already past the entry point is no conflict) */
  private busyAt(except: Ac, lo: number, hi: number) {
    const r = this.rw;
    return [...this.ac.values()].some((b) => {
      if (b === except || !GROUND_PH.includes(b.phase) || !this.strip(b)) return false;
      const al = (b.x - r.thr[0]) * r.u[0] + (b.y - r.thr[1]) * r.u[1];
      return al >= lo && al <= hi;
    });
  }
  private finalNear(m: number) { return [...this.ac.values()].some((b) => b.phase === "FINAL" && b.d < m); }
  private parked(except: Ac): XY[] { return [...this.ac.values()].filter((b) => b !== except && ["AT_STAND", "PUSH_REQ", "PARKED"].includes(b.phase)).map((b) => [b.x, b.y] as XY); }

  // ---------- commands ----------
  command(raw: string) {
    const toks = raw.trim().toUpperCase().replace(/[,.;:]/g, " ").split(/\s+/).filter(Boolean), cs = toks[0] ?? "", text = toks.slice(1).join(" ");
    const ph = PHRASES.find(([re]) => re.test(text));
    const [v0 = "", ...args] = ph ? [ph[1], ...text.replace(ph[0], "").trim().split(/\s+/).filter(Boolean)] : text.split(/\s+/).filter(Boolean);
    const a = this.ac.get(cs);
    if (!a) return this.sys(`NO AIRCRAFT ${cs}`);
    if (!a.ours) return this.sys(`${cs} IS NOT ON YOUR FREQUENCY`);
    if (!v0) return this.sys(`${cs}: NO INSTRUCTION`);
    const verb = ALIAS[v0] ?? v0, r = this.rw;
    const rwTok = args.find((t) => /^\d\d[LRC]?$/.test(t));
    if (["LU", "CTO", "CTL"].includes(verb) && rwTok && rwTok.slice(0, 2) !== r.name) return this.no(a, `runway ${rwTok} not active`);
    switch (verb) {
      case "PUSH":
        if (a.phase !== "PUSH_REQ" && a.phase !== "AT_STAND") return this.no(a, "not on stand");
        a.phase = "PUSHBACK"; a.pushed = 0; { const d = this.dRec.get(a.callsign); if (d && d.ob === undefined) d.ob = this.t; }
        return this.say(a, "pushback approved, pushing back");
      case "TAXI": {
        let mode = "dest", dest = "", hs = ""; const via: string[] = [];
        // natural phrasing: "TAXI TO RWY 27 VIA N, HOLD SHORT N3" (commas and filler words are ignored)
        const toks = args.map((t) => t.replace(/[,.;:]/g, "")).filter((t) => t && !["TO", "RWY", "RUNWAY", "TWY", "TAXIWAY", "OF", "AND", "THE", "POINT", "POSITION"].includes(t));
        for (const t of toks) {
          if (/^(RWY)?\d\d[LRC]?$/.test(t)) { const n = t.replace(/^RWY/, ""); if (mode === "dest" && !dest) dest = n; continue; } // "RWY14" in a route = crossing it, nothing to look up
          if (t === "VIA") mode = "via";
          else if (t === "HS" || t === "HOLDSHORT" || t === "HOLD" || t === "SHORT") mode = "hs";
          else if (mode === "via") via.push(t); else if (mode === "hs") hs = t; else if (!dest) dest = t;
        }
        if (a.kind === "DEP") {
          if (!["TAXI_REQ", "TAXI", "HOLD_SHORT"].includes(a.phase)) return this.no(a, "not ready for taxi");
          if (dest && /^\d\d$/.test(dest) && dest !== r.name) return this.no(a, `runway ${dest} not active`);
          const isHold = (v: string) => r.holds.some((h) => h.ref === v);
          const unknown = via.find((v) => !graphRefs.has(v) && !isHold(v));
          if (unknown) return this.no(a, `unknown taxiway ${unknown}`);
          const want = hs || (isHold(dest) ? dest : "") || [...via].reverse().find(isHold) || "";
          let hold = r.hold;
          if (want) {
            const c = r.holds.filter((h) => h.ref === want).sort((x, y) => dist(x.p, [a.x, a.y]) - dist(y.p, [a.x, a.y]));
            if (!c.length) return this.no(a, `no holding point ${want}`);
            hold = c[0];
          }
          if (r.len - hold.along < (HEAVY.has(a.type) ? 2400 : 1700)) return this.no(a, `${hold.ref} is too short for departure`);
          const rt = route(nearestNode([a.x, a.y]), nearestNode(hold.p), via, this.parked(a));
          if (!rt) return this.no(a, `cannot join ${via.join(" ")} to the holding point`);
          this.setPath(a, trimEnd(dedupe([[a.x, a.y], ...rt.pts]), a.len / 2 + 8));
          a.phase = "TAXI"; a.hold = false; a.lu = false; a.route = rt.refs.join(" "); a.holdP = rt.pts[rt.pts.length - 1]; a.holdAlong = hold.along;
          return this.say(a, `taxi runway ${r.name} via ${rt.refs.join(" ") || "direct"}, hold short ${hold.ref}`);
        }
        if (!["TAXI_IN_REQ", "TAXI_IN"].includes(a.phase)) return this.no(a, "not clear of the runway");
        if (dest) { const s = this.spots().find((x) => x.ref === dest); if (s && !this.taken(s.ref)) { a.standRef = s.ref; a.standP = s.p; a.standH = standHdg(s); a.parking = s.ref; } }
        const rt = route(nearestNode([a.x, a.y]), nearestNode(a.standP), via, this.parked(a));
        if (!rt) return this.no(a, "no route");
        const f = fwd(a.standH), park: XY = [a.standP[0] - f[0] * a.len * 0.4, a.standP[1] - f[1] * a.len * 0.4];
        const run = clamp(dist(rt.pts[rt.pts.length - 1], park), 12, 45), lead: XY = [park[0] - f[0] * run, park[1] - f[1] * run];
        this.setPath(a, dedupe([[a.x, a.y], ...rt.pts, lead, park]));
        a.phase = "TAXI_IN"; a.hold = false; a.route = rt.refs.join(" ");
        return this.say(a, `taxi to stand ${a.standRef} via ${rt.refs.join(" ") || "direct"}`);
      }
      case "HOLD": a.hold = true; return this.say(a, "holding position");
      case "CONT": a.hold = false; return this.say(a, "continuing");
      case "LU":
        if (a.phase === "HOLD_SHORT") { this.enterRunway(a); return this.say(a, `line up and wait runway ${r.name}`); }
        if (a.phase === "TAXI") { a.lu = true; return this.say(a, `taxi to holding point, line up and wait runway ${r.name}`); }
        if (["LINEUP", "LINED_UP"].includes(a.phase)) return this.say(a, "already lining up");
        return this.no(a, "not at the runway");
      case "CTO":
        if (a.phase === "HOLD_SHORT") this.enterRunway(a);
        else if (a.phase === "TAXI") a.lu = true;
        else if (!["LINEUP", "LINED_UP"].includes(a.phase)) return this.no(a, "not at the runway");
        a.cto = true; return this.say(a, `cleared for takeoff runway ${r.name}`);
      case "CTL":
        if (a.phase !== "FINAL") return this.no(a, "not on final");
        a.cleared = true; return this.say(a, `cleared to land runway ${r.name}`);
      case "GA":
        if (a.phase !== "FINAL") return this.no(a, "cannot go around now");
        return this.goAround(a, "as instructed", false);
      case "VAC":
        if (a.kind !== "ARR" || !["FINAL", "LANDING"].includes(a.phase)) return this.no(a, "not landing");
        a.exitWant = args[0] ?? ""; return this.say(a, `vacate ${a.exitWant || "next exit"}`);
      default: return this.sys(`UNKNOWN COMMAND ${v0}. TRY: PUSH, TAXI, LINE UP AND WAIT, CLEARED FOR TAKEOFF, CLEARED TO LAND, GO AROUND, VACATE, HOLD, CONTINUE`);
    }
  }

  // ---------- spawning ----------
  private spots() { return [...AF.gates, ...AF.stands].filter((s) => s.ref); }
  private taken(ref: string) { return [...this.ac.values()].some((a) => a.standRef === ref && ["AT_STAND", "PUSH_REQ", "PUSHBACK", "PARKED", "TAXI_IN_REQ", "TAXI_IN"].includes(a.phase)); }
  private pick(spot: string, type = "A320") {
    const want = spot.replace(/^(STAND|GATE|BAY)\s+/, ""), all = this.spots(), me = spanOf(type);
    const busy = [...this.ac.values()].filter((a) => ["AT_STAND", "PUSH_REQ", "PUSHBACK", "PARKED", "TAXI_IN_REQ", "TAXI_IN"].includes(a.phase)).map((a) => ({ p: a.standP, span: a.span }));
    const movers = [...this.ac.values()].filter((a) => GROUND_PH.includes(a.phase) || a.phase === "TAXI_REQ").map((a) => ({ p: [a.x, a.y] as XY, span: a.span }));
    const ok = (s: { ref: string; p: XY }) => !this.taken(s.ref) && busy.every((b) => dist(b.p, s.p) > (b.span + me) / 2 + 10)
      && movers.every((b) => dist(b.p, s.p) > (b.span + me) / 2 + 25);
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
      span: spanOf(s.type), ours: true, dest: kind === "DEP" ? s.to : s.from, lu: false, pen: 0, warned: false, lat: 0, holdAlong: 0, wps: [], wi: 0, tgtAlt: 0, stuck: 0, gw: "", gu: 0,
      path: [], cum: [0], turn: [], s: 0, hold: false, cleared: false, cto: false, said: false, standRef: "", standP: [0, 0], standH: 0, reqAt: 0,
      since: this.t, pd: 0, pushed: 0, d: 0, along: 0, holdP: null, exit: null, exitWant: "",
    };
  }
  
    private wxDelay() { return this.dly * (0.5 + this.rnd()); } // 0 in good weather
  private spawn() {
    const c = this.cfg, jit = () => 0.8 + 0.4 * this.rnd();
    // departures start at their stand: the first `initDep` are there from t=0, then one every ~depGap
    while (this.nDep < c.initDep || this.t >= this.nextDep) {
      const n = this.nDep, init = n < c.initDep, sobt = init ? 12 + n * c.reqGap : this.t + 15; // planned off-block time
      const s = this.sched(DEPARTURES, n), sp = this.pick(s.spot, s.type);
      if (!sp) break;
      const a = this.base(s, "DEP"), h = standHdg(sp), f = fwd(h); // park nose-in, exactly like the stand is drawn
      // weather delays the actual pushback request (ramp / handling), the board shows it against the plan
      Object.assign(a, { standRef: sp.ref, standP: sp.p, standH: h, parking: sp.ref, hdg: h, x: sp.p[0] - f[0] * a.len * 0.4, y: sp.p[1] - f[1] * a.len * 0.4, reqAt: sobt + this.wxDelay() });
      a.pd = this.pushDist([a.x, a.y], h); // straight back, stop on the taxiway centreline
      this.ac.set(a.callsign, a); this.nDep++; this.dRec.set(a.callsign, { s, sobt });
      if (!init) this.nextDep = this.t + c.depGap * jit();
    }
    while (this.t >= this.nextArr && !this.gaWaiting()) { // arrivals appear on final, ~18 NM out (further out = held, when the weather is bad)
      const s = this.sched(ARRIVALS, this.nArr), sp = this.pick(s.spot, s.type);
      const a = this.base(s, "ARR");
      Object.assign(a, { phase: "FINAL", d: 33000 + this.wxDelay() * 100, hdg: this.rw.hdg, standRef: sp?.ref ?? "", standP: sp?.p ?? [0, 0], standH: sp ? standHdg(sp) : 0, parking: sp?.ref ?? "" });
      this.ac.set(a.callsign, a); this.nArr++;
      this.aRec.set(a.callsign, { s, eta0: this.t + ARR_NOMINAL / (1 - this.head / 150) });
      this.nextArr = this.t + c.arrGap * jit();
      const k = this.rnd(); // weather go-arounds: decided now, flown when the aircraft is close to the runway
      const why = this.lvp ? (k < 0.3 ? "no runway in sight" : "") : this.rain >= 20 ? (k < 0.15 ? "windshear alert" : "") : this.rain > 0 ? (k < 0.05 ? "unstable approach" : "") : "";
      if (why) this.wxGo.set(a.callsign, why);
      this.say(a, `${s.from} inbound, ${Math.round(a.d / NM)} miles final runway ${this.rw.name}`, 0);
    }
  }

  // ---------- schedule board (built from the live sim, so traffic and weather show up in it) ----------
  private board(): Board {
    const T = this.t, c = this.cfg, c0 = this.clock0;
    const hm = (s: number) => { const m = Math.floor((((c0 + s) % 86400) + 86400) % 86400 / 60); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
    const dl = (s: number) => (Math.abs(s) < 10 ? "" : `${s < 0 ? "-" : "+"}${Math.floor(Math.abs(s) / 60)}:${String(Math.floor(Math.abs(s) % 60)).padStart(2, "0")}`);
    const dur = (from: string) => (60 + ([...from].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 5) * 45) * 60; // fake flight time for the origin's off-block
    const dep: { k: number; r: Sched }[] = [], arr: { k: number; r: Sched }[] = [];

    for (const [cs, d] of this.dRec) {
      const a = this.ac.get(cs); if (!a) { this.dRec.delete(cs); continue; }
      const est = d.off ?? Math.max((d.ob ?? Math.max(T, d.sobt)) + TAXI_OUT, T + 20);
      const spot = d.s.spot.replace(/^(STAND|GATE|BAY)\s+/, "") === a.standRef || !a.standRef ? d.s.spot : `STAND ${a.standRef}`;
      dep.push({ k: d.sobt, r: { ...d.s, spot, ob: hm(d.sobt), obD: d.ob !== undefined ? dl(d.ob - d.sobt) : T > d.sobt ? dl(T - d.sobt) : "", t: hm(est), tD: dl(est - (d.sobt + TAXI_OUT)) } });
    }
    for (let k = 0; k < 2; k++) { // next departures still to come
      const s = this.sched(DEPARTURES, this.nDep + k), sobt = Math.max(T, this.nextDep) + k * c.depGap;
      dep.push({ k: sobt, r: { ...s, ob: hm(sobt), obD: "", t: hm(sobt + TAXI_OUT), tD: "" } });
    }

    for (const [cs, r] of this.aRec) {
      const a = this.ac.get(cs); if (!a) { this.aRec.delete(cs); continue; }
      const est = r.land ?? (a.phase === "GO_AROUND" ? T + Math.max(0, 75 - (T - a.since)) + 280 : T + Math.max(0, a.d) / Math.max(a.v, 50));
      arr.push({ k: r.eta0, r: { ...r.s, ob: hm(r.eta0 - dur(r.s.from)), obD: "", t: hm(est), tD: dl(est - r.eta0) } });
    }
    for (let k = 0; k < 2; k++) { // next arrivals still to come
      const s = this.sched(ARRIVALS, this.nArr + k), eta = Math.max(T, this.nextArr) + k * c.arrGap + ARR_NOMINAL;
      arr.push({ k: eta, r: { ...s, ob: hm(eta - dur(s.from)), obD: "", t: hm(eta), tD: "" } });
    }
    const by = (x: { k: number }, y: { k: number }) => x.k - y.k;
    return { dep: dep.sort(by).map((x) => x.r), arr: arr.sort(by).map((x) => x.r) };
  }

  private pushDist(p: XY, h: number) {
    const f = fwd(h), d: XY = [-f[0], -f[1]]; let best = 150;
    for (const t of AF.taxiways) for (let i = 1; i < t.pts.length; i++) {
      const a = t.pts[i - 1], b = t.pts[i], ex = b[0] - a[0], ey = b[1] - a[1], den = d[0] * ey - d[1] * ex;
      if (Math.abs(den) < 1e-9) continue;
      const wx = a[0] - p[0], wy = a[1] - p[1], tt = (wx * ey - wy * ex) / den, u = (wx * d[1] - wy * d[0]) / den;
      if (u >= 0 && u <= 1 && tt > 12 && tt < best) best = tt;
    }
    if (best < 150) return clamp(best, 15, 120);
    return clamp(dist(p, this.nodeP(nearestNode(p))) + 5, 15, 80); // nothing straight behind it: back towards the nearest taxi node
  }

  private nodeP(i: number): XY { return nodes[i].p; }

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
  private blk: Ac | null = null; // who limited the last lead() result
  private lead(a: Ac) {
    const f = fwd(a.hdg); let cap = 99; this.blk = null;
    for (const b of this.ac.values()) {
      if (b === a || b.alt > 100 || ["AT_STAND", "PUSH_REQ", "PARKED", "FINAL"].includes(b.phase)) continue;
      if (a.gu > this.t && b.callsign === a.gw) continue; // conflict resolved by letting this one through
      const dx = b.x - a.x, dy = b.y - a.y, al = dx * f[0] + dy * f[1], lat = Math.abs(dx * f[1] - dy * f[0]);
      const gap = al - (a.len + b.len) / 2 - 15;
      if (al > 0 && lat < 22 && gap < 150) { const c = gap <= 0 ? 0 : Math.sqrt(2 * 1.2 * gap); if (c < cap) { cap = c; this.blk = b; } }
    }
    return cap;
  }
  /** follows a.path with a speed profile; true once the end is reached */
  private ground(a: Ac, dt: number, top: number): boolean {
    const tot = a.cum[a.cum.length - 1], rem = tot - a.s;
    if (a.path.length < 2 || rem < 0.8) { a.v = 0; a.gs = 0; return true; }
    const hLook = this.at(a, Math.min(tot, a.s + 12))[1];
    let vmax = a.hold ? 0 : top * this.taxiF * Math.max(0, 1 - Math.abs(angDiff(hLook, a.hdg)) / 75);
    for (let i = 1; i < a.cum.length - 1; i++) {
      const d = a.cum[i] - a.s; if (d < 0) continue; if (d > 160) break;
      if (a.turn[i] > 20) vmax = Math.min(vmax, Math.sqrt(3.5 * 3.5 + 2 * 1.2 * d));
    }
    const L = this.lead(a), b = this.blk;
    // two taxiing aircraft that block each other (head-on / crossing) would wait forever: the later callsign is let through, at a cost
    a.stuck = a.v < 0.3 && L === 0 && !a.hold ? a.stuck + dt : 0;
    if (a.stuck > 8 && b && b.stuck > 6 && a.callsign > b.callsign) { a.gw = b.callsign; a.gu = this.t + 25; a.stuck = 0; this.penalty(0.2, `TAXI CONFLICT ${a.callsign} / ${b.callsign}`); }
    vmax = Math.min(vmax, Math.sqrt(2 * 1.2 * Math.max(0, rem - 0.6)), L);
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
    this.setPath(a, dedupe([[a.x, a.y], hp, foot])); a.phase = "LINEUP"; a.hold = false; a.said = false; a.lu = false; a.along = al;
  }
  /** full missed approach: straight out, crosswind, extended downwind, base. It only rejoins when there is a gap. */
  private goAround(a: Ac, why: string, penal = true) {
    const r = this.rw, sd = this.rnd() < 0.7 ? 1 : -1;
    const P = (al: number, la: number): XY => [r.thr[0] + r.u[0] * al + r.left[0] * la * sd, r.thr[1] + r.u[1] * al + r.left[1] * la * sd];
    a.phase = "GO_AROUND"; a.since = this.t; a.cleared = false; a.cto = false; a.wi = 0; a.lat = 0; this.stats.ga++;
    a.wps = [P(7000, 0), P(7000, 7000), P(-24000, 7000), P(-42000, 7000), P(-GA_INT, 0)];
    this.say(a, `going around, ${why}, ${sd > 0 ? "left" : "right"} circuit`, 0.3);
    if (penal) this.penalty(0.3, `GO-AROUND ${a.callsign}: ${why.toUpperCase()}`);
  }
  /** room for a missed approach at its turn onto final: 3 NM ahead, 4.5 NM behind */
  private slotFree(a: Ac) {
    const t = dist([a.x, a.y], a.wps[4]) / 95 + 30;
    return ![...this.ac.values()].some((f) => {
      if (f === a) return false;
      if (f.phase === "GO_AROUND") return f.wi >= 4;
      const gap = f.d - f.v * t - GA_INT; // + = that aircraft ends up behind us
      return f.phase === "FINAL" && gap > -5500 && gap < 8000;
    });
  }
  /** the sequencer keeps new arrivals off the final while a missed approach is waiting for its slot */
  private gaWaiting() { return [...this.ac.values()].some((g) => g.phase === "GO_AROUND" && g.wi >= 2); }
  /** airborne: standard-rate turn towards a point, position integrated from heading */
  private fly(a: Ac, dt: number, to: XY, rate = 3) {
    a.hdg = turnTo(a.hdg, hdgOf([a.x, a.y], to), rate * dt);
    const f = fwd(a.hdg); a.x += f[0] * a.v * dt; a.y += f[1] * a.v * dt;
  }
  /** departure leaves the frequency but stays on the scope */
  private handoff(a: Ac) { a.ours = false; this.say(a, "contact departure, good day", 0.2); this.sys(`${a.callsign} HANDED OFF TO DEPARTURE`); }
  private sidPoints(a: Ac): XY[] {
    const fx = a.sid ? FIXES.find((f) => f.n.startsWith(a.sid!.slice(0, 4))) : undefined;
    const p = fx ? nmToM(fx.x, fx.y) : ([this.rw.u[0] * 40000, this.rw.u[1] * 40000] as XY), l = Math.hypot(p[0], p[1]) || 1;
    return [p, [(p[0] / l) * 140000, (p[1] / l) * 140000]];
  }
  private pickExit(a: Ac) {
    const ex = this.rw.exits, need = 300 + (HEAVY.has(a.type) ? 1250 : 1050) / this.grip;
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
          const f = fwd(a.hdg); let blocked = false;
          for (const b of this.ac.values()) { // wait for moving traffic behind the tail
            if (b === a || b.alt > 100 || ["AT_STAND", "PUSH_REQ", "PARKED"].includes(b.phase)) continue;
            const dx = b.x - a.x, dy = b.y - a.y, al = -(dx * f[0] + dy * f[1]), lat = Math.abs(dx * f[1] - dy * f[0]);
            if (al > 0 && al < a.pd - a.pushed + a.len / 2 + b.len / 2 + 25 && lat < (a.span + b.span) / 2 + 8) blocked = true;
          }
          if (blocked) { a.v = 0; a.gs = 0; if (!a.warned) { a.warned = true; this.say(a, "holding pushback, traffic behind", 0.3); } break; }
          a.warned = false;
          const st = Math.min(1.4 * dt, a.pd - a.pushed);
          a.x -= f[0] * st; a.y -= f[1] * st; a.pushed += st; a.v = 1.4; a.gs = 1.4 / KT;
          if (a.pushed >= a.pd - 1e-6) { a.phase = "TAXI_REQ"; a.v = 0; a.gs = 0; this.say(a, "pushback complete, request taxi", 0.5); }
          break;
        }
        case "TAXI":
          if (this.ground(a, dt, 10)) {
            if (a.lu || a.cto) this.enterRunway(a);
            else { a.phase = "HOLD_SHORT"; this.say(a, `holding short runway ${r.name}`, 0.5); }
          }
          break;
        case "LINEUP":
          if (!(a.pen & 1) && this.strip(a)) { // first crossing of the runway edge
            a.pen |= 1;
            if (this.busyAt(a, a.along - 250, a.along + 250)) this.penalty(1, `RUNWAY INCURSION ${a.callsign}: TRAFFIC AT THE ENTRY POINT`);
            else if (this.finalNear(1800)) this.penalty(1, `${a.callsign} LINED UP WITH TRAFFIC ON SHORT FINAL`);
          }
          if (this.ground(a, dt, 6)) a.phase = "LINED_UP";
          break;
        case "LINED_UP": {
          a.hdg = turnTo(a.hdg, r.hdg, 25 * dt);
          if (Math.abs(angDiff(a.hdg, r.hdg)) < 1.5) {
            if (!a.said) { a.said = true; this.say(a, `lined up and waiting runway ${r.name}`, 0.4); }
            if (a.cto) {
              a.phase = "ROLL"; a.v = 0; a.since = this.t;
              const gap = this.t - this.lastDepRoll, need = this.lastDepWake === "H" ? 120 : 60;
              if (this.busyAt(a, a.along - 100, r.len + 60)) this.penalty(1, `${a.callsign} TOOK OFF WITH TRAFFIC ON THE RUNWAY AHEAD`);
              else if (this.finalNear(2000)) this.penalty(0.5, `${a.callsign} DEPARTED WITH TRAFFIC ON SHORT FINAL`);
              if (gap < need) this.penalty(0.2, `WAKE SEPARATION ${a.callsign}: ${Math.round(gap)}s < ${need}s`);
              this.lastDepRoll = this.t; this.lastDepWake = a.wake; this.say(a, `rolling runway ${r.name}`, 0.3);
            }
          }
          break;
        }
        case "ROLL": {
          a.v += 1.5 * dt; a.along += a.v * dt; const p = pos(); a.x = p[0]; a.y = p[1]; a.hdg = r.hdg; a.gs = a.v / KT;
          if (a.v >= ((HEAVY.has(a.type) ? 160 : 146) - this.head) * KT) {
            a.phase = "AIRBORNE"; a.alt = 60; this.stats.dep++; const d = this.dRec.get(a.callsign); if (d) d.off = this.t;
            a.wps = this.sidPoints(a); a.wi = 0; a.tgtAlt = /^V/.test(a.dest) ? 33000 : 37000;
          }
          break;
        }
        case "AIRBORNE": {
          const vt = a.alt < 1500 ? 165 : a.alt < 3000 ? 190 : a.alt < 10000 ? 250 : a.alt < 20000 ? 300 : 330; // 250 kt below FL100
          a.v += clamp(vt * KT - a.v, -1.5 * dt, 1.1 * dt); a.gs = a.v / KT;
          a.alt = Math.min(a.tgtAlt, a.alt + ((a.alt < 3000 ? 2800 : a.alt < 10000 ? 2400 : a.alt < 20000 ? 1800 : 1300) / 60) * dt);
          if (a.alt < 400 || a.ours) { const f = fwd(a.hdg); a.x += f[0] * a.v * dt; a.y += f[1] * a.v * dt; } // runway heading until they leave the tower's airspace
          else {
            this.fly(a, dt, a.wps[a.wi]);
            if (a.wi < a.wps.length - 1 && dist([a.x, a.y], a.wps[a.wi]) < 2500) a.wi++;
          }
          if (a.ours && a.alt >= 2500 && Math.hypot(a.x, a.y) > 9000) this.handoff(a);
          if (Math.hypot(a.x, a.y) > 85000) this.ac.delete(a.callsign);
          break;
        }
        case "FINAL": {
          const nm = a.d / NM, vapp = HEAVY.has(a.type) ? 150 : 138;
          const ias = nm > 14 ? 200 : nm > 4 ? vapp + ((nm - 4) * (200 - vapp)) / 10 : vapp;
          a.gs = Math.max(60, ias - this.head); a.v = a.gs * KT;
          a.d -= a.v * dt; a.alt = 39 + clamp(a.d, 0, 32000) * 0.172;
          if (a.lat !== 0) { // intercepting from the circuit: close the lateral offset smoothly
            const k = Math.min(Math.abs(a.lat), 35 * dt) * Math.sign(a.lat); a.lat -= k;
            a.hdg = turnTo(a.hdg, r.hdg + (Math.abs(a.lat) > 1 ? Math.sign(a.lat) * (Math.asin(Math.min(1, 35 / a.v)) / rad) : 0), 3 * dt);
            if (Math.abs(a.lat) < 1) a.lat = 0;
          } else a.hdg = r.hdg;
          a.x = r.thr[0] - r.u[0] * a.d + r.left[0] * a.lat; a.y = r.thr[1] - r.u[1] * a.d + r.left[1] * a.lat;
          if (a.d < 1800 && this.wxGo.has(a.callsign)) { const why = this.wxGo.get(a.callsign)!; this.wxGo.delete(a.callsign); this.goAround(a, why, false); }
          else if (a.d < 1500 && !a.cleared) this.goAround(a, "no landing clearance");
          else if (a.d < 1200 && this.busyAt(a, -200, 2200)) this.goAround(a, "runway occupied");
          else if (a.d <= -300) {
            a.phase = "LANDING"; a.along = 300; a.alt = 39; a.lat = 0; a.exit = this.pickExit(a); this.stats.arr++; { const r2 = this.aRec.get(a.callsign); if (r2) r2.land = this.t; }
          }
          break;
        }
        case "LANDING": {
          a.v = Math.max(14, a.v - (HEAVY.has(a.type) ? 2.2 : 2.5) * this.grip * dt); a.along += a.v * dt;
          const p = pos(); a.x = p[0]; a.y = p[1]; a.gs = a.v / KT;
          if (!a.exit || (a.exitWant && a.exit.ref !== a.exitWant)) a.exit = this.pickExit(a);
          const ex = a.exit;
          if (ex && a.along >= ex.along - 6) { // leave on the stub and stop with the tail clear of the strip (no jump to a far taxiway node)
            const dn: XY = [ex.p[0] - a.x, ex.p[1] - a.y], dl = Math.hypot(dn[0], dn[1]) || 1, offP = (ex.p[0] - r.thr[0]) * r.nrm[0] + (ex.p[1] - r.thr[1]) * r.nrm[1];
            const more = Math.max(0, 70 - offP) / Math.max(0.3, Math.abs((dn[0] * r.nrm[0] + dn[1] * r.nrm[1]) / dl));
            this.setPath(a, dedupe([[a.x, a.y], ex.p, [ex.p[0] + (dn[0] / dl) * more, ex.p[1] + (dn[1] / dl) * more]])); a.s = 0; a.phase = "VACATING"; a.said = false;
          } else if (ex && a.along > ex.along + 30) a.exit = r.exits.find((e) => e.along > a.along + 200) ?? ex;
          break;
        }
        case "VACATING": {
          const done = this.ground(a, dt, 8);
          if (!a.said && !this.strip(a, 50)) { a.said = true; this.say(a, `runway ${r.name} vacated`, 0.5); }
          if (done) { a.phase = "TAXI_IN_REQ"; if (!a.said) this.say(a, `runway ${r.name} vacated`, 0.5); this.say(a, "request taxi to stand", 1.6); }
          break;
        }
        case "TAXI_IN": if (this.ground(a, dt, 10)) { a.phase = "PARKED"; a.since = this.t; a.hdg = a.standH; this.say(a, "on stand, thank you", 0.5); } break;
        case "PARKED": if (this.t - a.since > 150) this.ac.delete(a.callsign); break;
        case "GO_AROUND": {
          const vt = a.wi === 0 && a.alt < 1500 ? 155 : a.wi >= 4 ? 175 : 200; // Vapp+15 until clean, then circuit speed, slow for base/final
          a.v += clamp(vt * KT - a.v, -1.2 * dt, 1.5 * dt); a.gs = a.v / KT;
          if (a.wi < 4) {
            a.alt = Math.min(3000, a.alt + (a.alt < 1500 ? 33 : 25) * dt);
            this.fly(a, dt, a.wps[a.wi]);
            if (a.wi < 3 && dist([a.x, a.y], a.wps[a.wi]) < 1500) a.wi++;
            else if (a.wi === 3 && (this.slotFree(a) || dist([a.x, a.y], a.wps[3]) < 1500)) a.wi = 4; // no gap yet: keep flying the extended downwind
          } else {
            const I = a.wps[4];
            this.fly(a, dt, I); a.alt = Math.max(2900, a.alt - 6 * dt);
            if (dist([a.x, a.y], I) < 1200) {
              a.phase = "FINAL"; a.d = -((a.x - r.thr[0]) * r.u[0] + (a.y - r.thr[1]) * r.u[1]);
              a.lat = (a.x - r.thr[0]) * r.left[0] + (a.y - r.thr[1]) * r.left[1];
              this.say(a, `rejoining final runway ${r.name}, request landing clearance`, 0.5);
            }
          }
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
  ROLL: () => "TAKEOFF", AIRBORNE: (a) => (a.ours ? "AIRBORNE" : "DEPARTED"), FINAL: () => "FINAL", GO_AROUND: () => "GO AROUND", LANDING: () => "LANDED",
  VACATING: () => "VACATING", TAXI_IN_REQ: () => "LANDED", PARKED: () => "ARRIVED",
};