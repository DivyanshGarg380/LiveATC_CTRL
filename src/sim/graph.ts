import { AF, type XY } from "../data/airfield";

export type Edge = { to: number; len: number; ref?: string };
export const nodes: { p: XY; edges: Edge[] }[] = [];
export const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const ids = new Map<string, number>();
const idOf = (p: XY) => {
  const k = `${Math.round(p[0])},${Math.round(p[1])}`; // 1 m snap, OSM junctions share vertices
  let i = ids.get(k);
  if (i === undefined) { i = nodes.length; ids.set(k, i); nodes.push({ p, edges: [] }); }
  return i;
};
const segDist = (p: XY, a: XY, b: XY) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
};
// taxi routing never enters a runway strip: crossing needs an explicit clearance
const onRunway = (p: XY) => AF.runways.some((r) => segDist(p, r.pts[0], r.pts[r.pts.length - 1]) < 45);

for (const t of AF.taxiways) {
  for (let i = 1; i < t.pts.length; i++) {
    const a = t.pts[i - 1], b = t.pts[i];
    if (onRunway(a) || onRunway(b) || onRunway([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) continue;
    const ia = idOf(a), ib = idOf(b), len = dist(a, b);
    nodes[ia].edges.push({ to: ib, len, ref: t.ref });
    nodes[ib].edges.push({ to: ia, len, ref: t.ref });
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

export function nearestNode(p: XY): number {
  let best = -1, bd = Infinity;
  nodes.forEach((n, i) => { if (comp[i] !== main) return; const d = dist(n.p, p); if (d < bd) { bd = d; best = i; } });
  return best;
}

/** A*. Edges whose ref is in `via` are cheaper, so the route follows the cleared taxiways. */
export function route(from: number, to: number, via: string[] = []): XY[] | null {
  const g = new Map<number, number>([[from, 0]]), prev = new Map<number, number>(), open = new Set([from]);
  const h = (n: number) => dist(nodes[n].p, nodes[to].p);
  while (open.size) {
    let cur = -1, best = Infinity;
    for (const n of open) { const f = g.get(n)! + h(n); if (f < best) { best = f; cur = n; } }
    if (cur === to) { const out = [to]; while (prev.has(out[0])) out.unshift(prev.get(out[0])!); return out.map((i) => nodes[i].p); }
    open.delete(cur);
    for (const e of nodes[cur].edges) {
      const c = g.get(cur)! + e.len * (e.ref && via.includes(e.ref) ? 0.4 : 1);
      if (c < (g.get(e.to) ?? Infinity)) { g.set(e.to, c); prev.set(e.to, cur); open.add(e.to); }
    }
  }
  return null;
}