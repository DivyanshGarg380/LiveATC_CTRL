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
const len = (p: XY[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
const hdg = (a: XY, b: XY) => (Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180) / Math.PI;

const runways = R.runways.map((r) => ({ ref: r.ref ?? "", pts: r.pts.map(proj), d: "" }));
runways.forEach((r) => (r.d = path(r.pts)));

const taxiways = R.taxiways.map((t) => {
  const pts = t.pts.map(proj);
  return { ref: t.ref, lane: !!t.lane, pts, d: path(pts), len: len(pts) };
});
const aprons = R.aprons.map((a) => ({ d: path(a.pts.map(proj)) + "Z" }));
const terminals = R.terminals.map((a) => ({ d: path(a.pts.map(proj)) + "Z" }));
const gates = R.gates.map((g) => ({ ref: g.ref ?? "", p: proj(g.pt) }));
const stands = R.stands.map((g) => ({ ref: g.ref ?? "", p: proj(g.pt) }));

// one label per named taxiway segment long enough to read
const seenLabels = new Set<string>();
const labels = taxiways
  .filter((t) => {
    if (!t.ref || t.lane || t.len < 60 || seenLabels.has(t.ref)) return false;
    seenLabels.add(t.ref);
    return true;
  })
  .map((t) => ({ ref: t.ref!, p: t.pts[Math.floor(t.pts.length / 2)] }));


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

/** TEMP: drop mock flights onto real gates / taxiways / final until the sim exists */
export function placeMock(fl: Flight[]): Flight[] {
  const at = <T,>(a: T[], i: number) => a[i % a.length];
  const tx = taxiways.filter((t) => t.ref && !t.lane && t.len > 150);
  const spots = gates.length ? gates : stands;
  const rw = runways[0];
  if (!rw || !spots.length || !tx.length) return fl;
  let g = 0, t = 0, f = 0;

  return fl.map((fx) => {
    const spot = at(spots, g++);
    if (fx.status === "AT STAND" || fx.status === "PUSHBACK") return { ...fx, x: spot.p[0], y: spot.p[1], hdg: 180, parking: spot.ref || fx.parking };
    if (fx.status === "FINAL") {
      const [p0, p1] = rw.pts;
      const dx = p0[0] - p1[0], dy = p0[1] - p1[1], d = Math.hypot(dx, dy);
      const o = 500 + f++ * 700;
      return { ...fx, x: p0[0] + (dx / d) * o, y: p0[1] + (dy / d) * o, hdg: hdg([p0[0] + (dx / d) * o, p0[1] + (dy / d) * o], p0), parking: spot.ref || fx.parking };
    }
    const tw = at(tx, t++ * 3), i = Math.floor(tw.pts.length / 2);
    return { ...fx, x: tw.pts[i][0], y: tw.pts[i][1], hdg: hdg(tw.pts[i], tw.pts[Math.min(i + 1, tw.pts.length - 1)]), parking: spot.ref || fx.parking };
  });
}