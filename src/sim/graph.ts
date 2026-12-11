import { AF, type XY } from "../data/airfield";

export type Edge = { to: number; len: number; ref?: string; st: boolean };
export const nodes: { p: XY; edges: Edge[] }[] = [];
export const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const ids = new Map<string, number>();
const idOf = (p: XY) => {
  const k = `${Math.round(p[0])},${Math.round(p[1])}`; // 1 m snap, OSM junctions share vertices
  let i = ids.get(k);
  if (i === undefined) { i = nodes.length; ids.set(k, i); nodes.push({ p, edges: [] }); }
  return i;
};
export const segDist = (p: XY, a: XY, b: XY) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
};
// taxi routing never enters a runway strip: crossing needs an explicit clearance
const spots = [...AF.gates, ...AF.stands].map((x) => x.p);
const nearStand = (p: XY) => spots.some((q) => dist(p, q) < 28); // lead-in lanes: avoid cutting through stands
// only the active 09/27 strip is closed to routing; the crossing runway 14/32 is unused, so taxiways may cross it
const onRunway = (p: XY) => AF.runways.some((r) => r.ref === "09/27" && segDist(p, r.pts[0], r.pts[r.pts.length - 1]) < 45);

for (const t of AF.taxiways) {
  for (let i = 1; i < t.pts.length; i++) {
    const a = t.pts[i - 1], b = t.pts[i];
    if (onRunway(a) || onRunway(b) || onRunway([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) continue;
    const ia = idOf(a), ib = idOf(b), len = dist(a, b), st = nearStand([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    nodes[ia].edges.push({ to: ib, len, ref: t.ref, st });
    nodes[ib].edges.push({ to: ia, len, ref: t.ref, st });
  }
}

// largest connected component only (drops stray OSM fragments)
const comp = new Int32Array(nodes.length).fill(-1);
const sizes: number[] = [];
nodes.forEach((_, s) => {
  if (comp[s] >= 0) return;
  const id = sizes.length; let n = 0; const st = [s]; comp[s] = id;
  while (st.length) { const c = st.pop()!; n++; for (const e of nodes[c].edges) if (comp[e.to] < 0) { comp[e.to] = id; st.push(e.to); } }
  sizes.push(n);
});
const main = sizes.indexOf(Math.max(...sizes));
export const graphRefs = new Set(nodes.flatMap((n) => n.edges.map((e) => e.ref).filter((r): r is string => !!r)));
export const inMain = (i: number) => comp[i] === main;

export function nearestNode(p: XY): number {
  let best = -1, bd = Infinity;
  nodes.forEach((n, i) => { if (comp[i] !== main) return; const d = dist(n.p, p); if (d < bd) { bd = d; best = i; } });
  return best;
}

/**
 * A*. Cleared taxiways (`via`) are strongly preferred, other named taxiways and unnamed apron lanes are discouraged,
 * stand lead-ins and lanes next to parked aircraft are almost never used. Returns the points plus the taxiway refs actually used.
 */
export function route(from: number, to: number, via: string[] = [], avoid: XY[] = []): { pts: XY[]; refs: string[] } | null {
  const g = new Map<number, number>([[from, 0]]), prev = new Map<number, [number, string | undefined]>(), open = new Set([from]);
  const h = (n: number) => dist(nodes[n].p, nodes[to].p);
  while (open.size) {
    let cur = -1, best = Infinity;
    for (const n of open) { const f = g.get(n)! + h(n); if (f < best) { best = f; cur = n; } }
    if (cur === to) {
      const ids = [to], refs: string[] = [];
      while (prev.has(ids[0])) { const [p, r] = prev.get(ids[0])!; if (r && refs[0] !== r) refs.unshift(r); ids.unshift(p); }
      return { pts: ids.map((i) => nodes[i].p), refs };
    }
    open.delete(cur);
    for (const e of nodes[cur].edges) {
      const m = e.ref && via.includes(e.ref) ? 0.3 : via.length ? (e.ref ? 3 : 1.6) : 1;
      const mid: XY = [(nodes[cur].p[0] + nodes[e.to].p[0]) / 2, (nodes[cur].p[1] + nodes[e.to].p[1]) / 2];
      const c = g.get(cur)! + e.len * m * (e.st ? 6 : 1) * (avoid.some((q) => dist(q, mid) < 40) ? 12 : 1); // keep wings clear of parked aircraft
      if (c < (g.get(e.to) ?? Infinity)) { g.set(e.to, c); prev.set(e.to, [cur, e.ref]); open.add(e.to); }
    }
  }
  return null;
}