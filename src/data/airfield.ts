import raw from "./vabb.json";
import type { Flight } from "./mock";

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
  return { ref, pts: [a, b] as XY[], d: path([a, b]) };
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

export const AF = { runways, taxiways, aprons, terminals, gates, stands, labels, runwayEnds, bounds };
export const AF_STATS = {
  taxiways: new Set(taxiways.filter((t) => t.ref && !t.lane).map((t) => t.ref)).size,
  gates: gates.length,
  stands: stands.length,
};

/** TEMP: drop mock flights on real stands / taxiways / the 27 approach until the sim exists */
export function placeMock(fl: Flight[]): Flight[] {
  const at = <T,>(a: T[], i: number) => a[i % a.length];
  const tx = taxiways.filter((t) => t.ref && !t.lane && t.len > 150);
  const spots = stands.length ? stands : gates;
  const rw = runways.find((r) => r.ref === "09/27") ?? runways[0];
  if (!rw || !spots.length || !tx.length) return fl;
  const [w, e] = rw.pts[0][0] < rw.pts[1][0] ? [rw.pts[0], rw.pts[1]] : [rw.pts[1], rw.pts[0]]; // west, east ends
  const ux = (e[0] - w[0]) / dist(e, w), uy = (e[1] - w[1]) / dist(e, w);                         // west -> east
  let g = 0, t = 0, f = 0;

  return fl.map((fx) => {
    const spot = at(spots, g++ * 7);
    const parking = spot.ref || fx.parking;
    if (fx.status === "AT STAND" || fx.status === "PUSHBACK") return { ...fx, x: spot.p[0], y: spot.p[1], hdg: 180, parking };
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