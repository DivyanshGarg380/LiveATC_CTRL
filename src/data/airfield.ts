import raw from "./vabb.json";
import { ARRIVALS, DEPARTURES, type Flight } from "./mock";
import { aircraftProfile } from "../lib/aircraft";

export type XY = [number, number];
type LL = [number, number];
type Raw = {
  runways: { ref?: string; pts: LL[] }[];
  taxiways: { ref?: string; pts: LL[]; lane?: boolean }[];
  aprons: { pts: LL[] }[];
  terminals: { pts: LL[] }[];
  gates: { ref?: string; pt: LL }[];
  stands: { ref?: string; pt: LL }[];
};
const R = raw as unknown as Raw;

const rp = R.runways.flatMap((r) => r.pts);
const lon0 = rp.reduce((s, p) => s + p[0], 0) / (rp.length || 1);
const lat0 = rp.reduce((s, p) => s + p[1], 0) / (rp.length || 1);
const proj = ([lon, lat]: LL): XY => [(lon - lon0) * 111320 * Math.cos((lat0 * Math.PI) / 180), -(lat - lat0) * 110540];
const path = (p: XY[]) => "M" + p.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("L");
const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const len = (p: XY[]) => p.slice(1).reduce((s, q, i) => s + dist(q, p[i]), 0);
const hdg = (a: XY, b: XY) => (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI;
const clean = (r?: string) => (r ?? "").replace(/^(bay|gate|stand)\s*/i, "").trim();
const mid = (p: XY[]): XY => {
  let h = len(p) / 2;
  for (let i = 1; i < p.length; i++) {
    const d = dist(p[i - 1], p[i]);
    if (h <= d) { const t = h / d; return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; }
    h -= d;
  }
  return p[p.length - 1];
};

// merge every way of a runway (incl. displaced-threshold parts) into one straight centreline
const byRef = new Map<string, XY[]>();
for (const r of R.runways) byRef.set(r.ref ?? "", [...(byRef.get(r.ref ?? "") ?? []), ...r.pts.map(proj)]);
const runways = [...byRef].map(([ref, pts]) => {
  const far = (from: XY) => pts.reduce((m, p) => (dist(p, from) > dist(m, from) ? p : m), from);
  const b = far(pts[0]), a = far(b);
  return { ref, pts: [a, b] as XY[] };
}).map((r) => {
  // OSM runway ways stop short of the real threshold: extend each end to the last taxiway junction lying on the centreline
  const [a0, b0] = r.pts; let a = a0, b = b0;
  const L = dist(a0, b0), ux = (b0[0] - a0[0]) / L, uy = (b0[1] - a0[1]) / L;
  const tp = R.taxiways.flatMap((t) => t.pts.map(proj));
  for (const q of tp) {
    const al = (q[0] - a0[0]) * ux + (q[1] - a0[1]) * uy, off = Math.abs(-(q[0] - a0[0]) * uy + (q[1] - a0[1]) * ux);
    if (off > 12) continue;
    if (al > L && al < L + 500 && al > dist(a0, b)) b = [a0[0] + ux * al, a0[1] + uy * al];
    if (al < 0 && al > -500 && -al > dist(a, a0)) a = [a0[0] + ux * al, a0[1] + uy * al];
  }
  if (r.ref === "09/27") {
    // Jeppesen 10-9A: usable length 3448 m; TWY N3 is 258 m from the 27 end (RWY 27 TORA from N3 = 3190 m)
    const [w, e] = a0[0] < b0[0] ? [a0, b0] : [b0, a0];
    const wl = dist(w, e), wx = (e[0] - w[0]) / wl, wy = (e[1] - w[1]) / wl;
    const n3 = R.taxiways.filter((t) => t.ref === "N3").flatMap((t) => t.pts.map(proj))
      .reduce((m, q) => (Math.abs(-(q[0] - w[0]) * wy + (q[1] - w[1]) * wx) < Math.abs(-(m[0] - w[0]) * wy + (m[1] - w[1]) * wx) ? q : m));
    const al3 = (n3[0] - w[0]) * wx + (n3[1] - w[1]) * wy;
    const W: XY = [w[0] + wx * (al3 + 258 - 3448), w[1] + wy * (al3 + 258 - 3448)];
    const E: XY = [w[0] + wx * (al3 + 258), w[1] + wy * (al3 + 258)];
    return { ref: r.ref, pts: [W, E] as XY[], d: path([W, E]) };
  }
  return { ref: r.ref, pts: [a, b] as XY[], d: path([a, b]) };
});

const taxiways = R.taxiways.map((t) => {
  const pts = t.pts.map(proj);
  return { ref: t.ref, lane: !!t.lane, pts, d: path(pts), len: len(pts) };
});
const aprons = R.aprons.map((a) => ({ d: path(a.pts.map(proj)) + "Z" }));
const terminals = R.terminals.map((a) => ({ d: path(a.pts.map(proj)) + "Z" }));
const gates = R.gates.map((g) => ({ ref: clean(g.ref), p: proj(g.pt) }));
const stands = R.stands.map((g) => ({ ref: clean(g.ref), p: proj(g.pt) }));

// one label per taxiway designator, on its longest piece
const best = new Map<string, (typeof taxiways)[number]>();
for (const t of taxiways) if (t.ref && !t.lane && t.len > 50 && (best.get(t.ref)?.len ?? 0) < t.len) best.set(t.ref, t);
const labels = [...best].map(([ref, t]) => ({ ref, p: mid(t.pts) }));

// RUNWAY EXITS 09/27 from the Jeppesen VABB chart (10-9A usable lengths, 10-1P2 preferred exits).
// d = metres from the west (09) end, side = N (apron side) / S
const EXITS_0927: { ref: string; d: number; side: "N" | "S" }[] = [
  { ref: "N", d: 260, side: "N" }, { ref: "N10", d: 400, side: "N" }, { ref: "N9", d: 599, side: "N" },
  { ref: "N8", d: 913, side: "N" }, { ref: "N7", d: 1391, side: "N" }, { ref: "N6", d: 1566, side: "N" },
  { ref: "S7", d: 1427, side: "S" }, { ref: "Q", d: 2000, side: "S" },
  { ref: "E", d: 2349, side: "N" }, { ref: "E1", d: 2394, side: "S" }, { ref: "N5", d: 2600, side: "N" },
  { ref: "N4", d: 2814, side: "N" }, { ref: "N3", d: 3190, side: "N" }, { ref: "N1", d: 3448, side: "N" },
];
const exits: { ref: string; p: XY }[] = [];
for (const rw of runways) {
  const [a, b] = rw.pts[0][0] < rw.pts[1][0] ? rw.pts : [rw.pts[1], rw.pts[0]], L = dist(a, b), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const sOff = (q: XY) => -(q[0] - a[0]) * uy + (q[1] - a[1]) * ux; // + = south
  const along = (q: XY) => (q[0] - a[0]) * ux + (q[1] - a[1]) * uy;
  const cands: { ref: string; q: XY; d: number; side: "N" | "S" }[] = [];
  taxiways.forEach((t) => {
    if (t.lane) return;
    const idx = t.pts.findIndex((q) => Math.abs(sOff(q)) < 22 && along(q) > -30 && along(q) < L + 30);
    if (idx < 0) return;
    for (const step of [1, -1]) {
      let j = idx;
      while (j + step >= 0 && j + step < t.pts.length && Math.abs(sOff(t.pts[j])) < 48) j += step;
      const q = t.pts[j];
      if (Math.abs(sOff(q)) < 30 || dist(q, t.pts[idx]) > 200) continue;
      cands.push({ ref: t.ref ?? "", q, d: along(t.pts[idx]), side: sOff(q) > 0 ? "S" : "N" });
    }
  });
  if (rw.ref === "09/27") {
    // order-preserving match: stubs and chart exits are both sorted west -> east, so the sequence
    // can never swap (N10, N9, N8 ...). Stubs that share an end point are merged first.
    for (const side of ["N", "S"] as const) {
      const E = EXITS_0927.filter((e) => e.side === side).sort((x, y) => x.d - y.d);
      const C: typeof cands = [];
      for (const c of cands.filter((c) => c.side === side).sort((x, y) => x.d - y.d)) if (!C.some((k) => dist(k.q, c.q) < 60)) C.push(c);
      const n = E.length, m = C.length, PEN = 400, INF = 1e9;
      const dp = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, () => (i === 0 ? 0 : INF)));
      const ch = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(0)); // 0 skip stub, 1 match, 2 skip name
      for (let i = 1; i <= n; i++) for (let j = 0; j <= m; j++) {
        let best = dp[i - 1][j] + PEN, c = 2;
        if (j > 0) {
          const skip = dp[i][j - 1], match = dp[i - 1][j - 1] + Math.abs(C[j - 1].d - E[i - 1].d);
          if (skip < best) { best = skip; c = 0; }
          if (match < best) { best = match; c = 1; }
        }
        dp[i][j] = best; ch[i][j] = c;
      }
      for (let i = n, j = m; i > 0 && j >= 0;) {
        const c = ch[i][j];
        if (c === 1) { exits.push({ ref: E[i - 1].ref, p: C[j - 1].q }); i--; j--; }
        else if (c === 0) j--;
        else i--;
      }
    }
  } else {
    for (const c of cands) if (c.ref && !exits.some((e) => e.ref === c.ref && dist(e.p, c.q) < 150)) exits.push({ ref: c.ref, p: c.q });
  }
}

// hold-short bars: on every taxiway that meets a runway, 75 m from the runway centreline (real OSM geometry)
const holds: { p: XY; a: number }[] = [];
for (const rw of runways) {
  const [a, b] = rw.pts, L = dist(a, b), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const off = (q: XY) => Math.abs(-(q[0] - a[0]) * uy + (q[1] - a[1]) * ux);
  const al = (q: XY) => (q[0] - a[0]) * ux + (q[1] - a[1]) * uy;
  for (const t of taxiways) {
    if (t.lane) continue;
    const i0 = t.pts.findIndex((q) => off(q) < 22 && al(q) > -30 && al(q) < L + 30);
    if (i0 < 0) continue;
    for (const st of [1, -1]) {
      for (let j = i0; j + st >= 0 && j + st < t.pts.length; j += st) {
        const p0 = t.pts[j], p1 = t.pts[j + st];
        if (off(p1) < 75) continue;
        const k = (75 - off(p0)) / (off(p1) - off(p0) || 1), q: XY = [p0[0] + (p1[0] - p0[0]) * k, p0[1] + (p1[1] - p0[1]) * k];
        if (!holds.some((h) => dist(h.p, q) < 35)) holds.push({ p: q, a: (Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180) / Math.PI });
        break;
      }
    }
  }
}

// runway designators at the correct ends
const runwayEnds = runways.flatMap((r) => {
  if (r.pts.length < 2) return [];
  const [a, b] = r.ref.split("/");
  const h = (hdg(r.pts[0], r.pts[r.pts.length - 1]) + 360) % 360;
  const diff = (n: string) => Math.abs(((+n.slice(0, 2) * 10 - h + 540) % 360) - 180);
  const [first, second] = b && diff(a) > diff(b) ? [b, a] : [a, b];
  return [{ label: first, p: r.pts[0] }, ...(second ? [{ label: second, p: r.pts[r.pts.length - 1] }] : [])];
});

const all = [...runways, ...taxiways].flatMap((x) => x.pts);
const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
const pad = 250;
const bounds = {
  x: Math.min(...xs) - pad, y: Math.min(...ys) - pad,
  w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2,
};

export const AF = { holds, exits, runways, taxiways, aprons, terminals, gates, stands, labels, runwayEnds, bounds };
export const AF_STATS = {
  taxiways: new Set(taxiways.filter((t) => t.ref && !t.lane).map((t) => t.ref)).size,
  gates: gates.length,
  stands: stands.length,
};

// ---------------------------------------------------------------------------------------------
// Parking geometry
// ---------------------------------------------------------------------------------------------
type Seg = [XY, XY];
const termEdges: Seg[] = R.terminals.flatMap((t) => {
  const q = t.pts.map(proj);
  return q.map((a, i) => [a, q[(i + 1) % q.length]] as Seg);
});
const laneEdges: Seg[] = taxiways.flatMap((t) => t.pts.slice(1).map((b, i) => [t.pts[i], b] as Seg));

/** closest point on any segment to p, and its distance */
function nearestOn(p: XY, segs: Seg[]): { q: XY; d: number } | undefined {
  let best: { q: XY; d: number } | undefined;
  for (const [a, b] of segs) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
    const q: XY = [a[0] + dx * t, a[1] + dy * t], d = dist(p, q);
    if (!best || d < best.d) best = { q, d };
  }
  return best;
}

/**
 * Nose-in heading for a parking position.
 * Contact stands face the terminal face squarely (perpendicular to the nearest building edge).
 * Remote stands sit nose-in, perpendicular to the taxilane they push back onto (tail towards the lane).
 */
function parkHeading(p: XY): number {
  const term = nearestOn(p, termEdges);
  const lane = nearestOn(p, laneEdges);
  // frontage direction = principal axis of the neighbouring stands (they are laid out in a row along the building face),
  // which ignores the jagged finger edges of the terminal outline
  const row = [...stands, ...gates].map((s) => s.p).filter((q) => dist(q, p) < 130);
  let nx = 0, ny = 0;
  if (row.length >= 3) {
    const mx = row.reduce((s, q) => s + q[0], 0) / row.length, my = row.reduce((s, q) => s + q[1], 0) / row.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const q of row) { sxx += (q[0] - mx) ** 2; syy += (q[1] - my) ** 2; sxy += (q[0] - mx) * (q[1] - my); }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);          // principal axis angle
    nx = -Math.sin(th); ny = Math.cos(th);                     // normal to the row
  } else {
    const q = term && term.d < 260 ? term.q : lane?.q;
    if (!q || dist(p, q) < 1) return 0;
    nx = q[0] - p[0]; ny = q[1] - p[1]; const l = Math.hypot(nx, ny); nx /= l; ny /= l;
  }
  // contact stands: nose towards the building; remote stands: tail towards the taxilane they push back onto
  const target = term && term.d < 260 ? term.q : undefined;
  const sign = target ? Math.sign((target[0] - p[0]) * nx + (target[1] - p[1]) * ny) || 1
    : lane ? Math.sign((p[0] - lane.q[0]) * nx + (p[1] - lane.q[1]) * ny) || 1 : 1;
  return Math.round((hdg([0, 0], [nx * sign, ny * sign]) + 360) % 360);
}
const fwd = (h: number): XY => [Math.sin((h * Math.PI) / 180), -Math.cos((h * Math.PI) / 180)]; // unit vector along heading (x east, y south)
const wingspanOf = (type: string) => aircraftProfile(type)?.span ?? 36;
const lengthOf = (type: string) => aircraftProfile(type)?.length ?? 38;

type Spot = { ref: string; p: XY };
const spotByRef = (ref: string): Spot | undefined => stands.find((s) => s.ref === ref) ?? gates.find((g) => g.ref === ref);
const scheduled = new Map([...DEPARTURES, ...ARRIVALS].map((s) => [s.callsign, clean(s.spot)]));

/** TEMP: drop mock flights on real stands / taxiways / the 27 approach until the sim exists */
export function placeMock(fl: Flight[]): Flight[] {
  const at = <T,>(a: T[], i: number) => a[i % a.length];
  const tx = taxiways.filter((t) => t.ref && !t.lane && t.len > 150);
  const rw = runways.find((r) => r.ref === "09/27") ?? runways[0];
  if (!rw || !(stands.length || gates.length) || !tx.length) return fl;
  const [w, e] = rw.pts[0][0] < rw.pts[1][0] ? [rw.pts[0], rw.pts[1]] : [rw.pts[1], rw.pts[0]];
  const ux = (e[0] - w[0]) / dist(e, w), uy = (e[1] - w[1]) / dist(e, w);
  let t = 0, f = 0;

  // Fallback stands: named, close to a terminal (a real gate-side stand), best first
  const fallback = [...stands, ...gates].filter((s) => s.ref && (nearestOn(s.p, termEdges)?.d ?? 1e9) < 240)
    .sort((a, b) => (nearestOn(a.p, termEdges)?.d ?? 0) - (nearestOn(b.p, termEdges)?.d ?? 0));
  const used: Spot[] = [];
  const pickSpot = (fx: Flight): Spot => {
    // 1) the stand the schedule assigned; 2) otherwise a free, uncrowded stand beside the terminal
    const want = spotByRef(scheduled.get(fx.callsign) ?? "");
    if (want && !used.some((u2) => dist(u2.p, want.p) < 25)) return want;
    return fallback.find((c) => !used.some((u2) => dist(u2.p, c.p) < 25 + wingspanOf(fx.type))) ?? fallback[used.length % fallback.length];
  };

  return fl.map((fx) => {
    const parking = scheduled.get(fx.callsign) || fx.parking;
    if (fx.status === "AT STAND" || fx.status === "PUSHBACK") {
      const spot = pickSpot(fx);
      used.push(spot);
      const h = parkHeading(spot.p), d = fwd(h);
      // the stand marker is the nose-wheel stop: the fuselage centre sits behind it along the heading
      let off = lengthOf(fx.type) * 0.4;
      // pushback: tail-first, away from the building; nose stays pointed at the stand
      if (fx.status === "PUSHBACK") off += 28;
      return { ...fx, x: spot.p[0] - d[0] * off, y: spot.p[1] - d[1] * off, hdg: h, parking: spot.ref || parking };
    }
    if (fx.status === "FINAL") {
      const o = 700 + f++ * 900, p: XY = [e[0] + ux * o, e[1] + uy * o];
      return { ...fx, x: p[0], y: p[1], hdg: hdg(p, e), parking };
    }
    if (fx.status === "LINE UP" || fx.status === "TAKEOFF") {
      const p: XY = [e[0] - ux * 220, e[1] - uy * 220];
      return { ...fx, x: p[0], y: p[1], hdg: hdg(e, w), parking };
    }
    const tw = at(tx, t++ * 3), i = Math.floor(tw.pts.length / 2);
    return { ...fx, x: tw.pts[i][0], y: tw.pts[i][1], hdg: hdg(tw.pts[i], tw.pts[Math.min(i + 1, tw.pts.length - 1)]), parking };
  });
}