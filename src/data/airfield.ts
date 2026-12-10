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

// OSM tags the far-east exit (curve + straight stub to the runway, lon ~72.8800-72.8805) as "N1",
// same as the parallel taxiway. On the chart that exit is N2, so re-tag those two ways.
const N2_WAYS: LL[] = [
  [72.8800684, 19.0905713], // corner + diagonal down to the runway at ~72.8792
  [72.8805284, 19.0896427], // straight stub down to the runway at ~72.8800
];
for (const t of R.taxiways) {
  if (t.ref === "N1" && N2_WAYS.some((f) => t.pts[0][0] === f[0] && t.pts[0][1] === f[1])) t.ref = "N2";
}

// OSM tags two extra ways as "N9": a diagonal exit to the runway near lon 72.8553 and the loop spur off it.
// The chart has only one N9 (the straight exit near lon 72.8512), so drop those two ways by their first node.
const DROP_WAYS: { ref: string; first: LL }[] = [
  { ref: "N9", first: [72.851231, 19.0902604] },  // diagonal N9 -> runway at ~72.8553
  { ref: "N9", first: [72.8525043, 19.0894224] }, // loop spur off that diagonal
];
R.taxiways = R.taxiways.filter((t) => !DROP_WAYS.some((d) => t.ref === d.ref && t.pts[0][0] === d.first[0] && t.pts[0][1] === d.first[1]));

import extra from "./vabb_extra_taxiways.json";
R.taxiways.push(...(extra as Raw["taxiways"]));

const rp = R.runways.flatMap((r) => r.pts);
const lon0 = rp.reduce((s, p) => s + p[0], 0) / (rp.length || 1);
const lat0 = rp.reduce((s, p) => s + p[1], 0) / (rp.length || 1);
export const ORIGIN = { lon: lon0, lat: lat0 };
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
const isAGate = (ref?: string) => /^A\d{1,2}$/i.test(clean(ref)); // Terminal 1A contact stands A1-A12
const gates = [
  ...R.gates.map((g) => ({ ref: clean(g.ref), p: proj(g.pt) })),
  ...R.stands.filter((s) => isAGate(s.ref)).map((s) => ({ ref: clean(s.ref), p: proj(s.pt) })),
];
const dropStand = (ref?: string) => {
  const n = clean(ref);
  return /^V\d+[LR]?$/i.test(n) || (/^\d+A?$/.test(n) && parseInt(n, 10) <= 40);
};
const R_LANE: Record<string, LL> = {
  R1: [72.874, 19.09195], R2: [72.8747, 19.09195], R3: [72.8754, 19.09195], R4: [72.8761, 19.09195],
};
const stands = R.stands
  .filter((s) => !dropStand(s.ref) && !isAGate(s.ref) && clean(s.ref) !== "R5")
  .map((g) => ({ ref: clean(g.ref), p: proj(R_LANE[clean(g.ref)] ?? g.pt) }));


// Spread crowded gates/stands: pairwise repulsion with a minimum spacing.
// Collinear rows stay on their line and keep their order; pinned items don't move.
function spread<T extends { p: XY }>(items: T[], min: number, pin: (t: T) => boolean = () => false) {
  for (let k = 0; k < 400; k++) {
    let moved = false;
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j], d = dist(a.p, b.p);
      if (d >= min) continue;
      const nx = d > 0.01 ? (b.p[0] - a.p[0]) / d : 1, ny = d > 0.01 ? (b.p[1] - a.p[1]) / d : 0;
      const need = min - d + 0.01, pa = pin(a), pb = pin(b);
      if (pa && pb) continue;
      const sa = pa ? 0 : pb ? need : need / 2, sb = pb ? 0 : pa ? need : need / 2;
      a.p[0] -= nx * sa; a.p[1] -= ny * sa; b.p[0] += nx * sb; b.p[1] += ny * sb;
      moved = true;
    }
    if (!moved) break;
  }
}
// Gates 9-20: one straight, evenly spaced row in number order, anchored at gate 20
{
  const isRow = (g: { ref: string }) => /^(9|1\d|20)$/.test(g.ref);
  const row = gates.filter(isRow);
  const g20 = row.find((g) => g.ref === "20")!, g9 = row.find((g) => g.ref === "9")!;
  const d = dist(g20.p, g9.p) || 1, ux = (g9.p[0] - g20.p[0]) / d, uy = (g9.p[1] - g20.p[1]) / d;
  const o: XY = [g20.p[0], g20.p[1]];
  for (const g of row) { const k = 20 - +g.ref; g.p = [o[0] + ux * k * 25, o[1] + uy * k * 25]; }
  spread(gates.filter((g) => !isRow(g)), 32); // other gates (69-78 etc.) just get more room
}


// Chart labels are anchored to their named paths. Never assign a different name
// to a nearby runway stub: distance-based matching put N6 on W and hid N9.
const nearestOnNamedPath = (ref: string, ll: LL): XY | undefined => {
  const target = proj(ll);
  let nearest: XY | undefined, bestDistance = Infinity;
  for (const t of taxiways) {
    if (t.ref !== ref || t.lane) continue;
    for (let i = 1; i < t.pts.length; i++) {
      const a = t.pts[i - 1], b = t.pts[i];
      const dx = b[0] - a[0], dy = b[1] - a[1], d2 = dx * dx + dy * dy;
      const f = d2 ? Math.max(0, Math.min(1, ((target[0] - a[0]) * dx + (target[1] - a[1]) * dy) / d2)) : 0;
      const q: XY = [a[0] + f * dx, a[1] + f * dy];
      const d = dist(target, q);
      if (d < bestDistance) { bestDistance = d; nearest = q; }
    }
  }
  return nearest;
};

// Read west to east: N, N10, N9, N8, N7, N6, W, E, N5, N4, N3, N2.
// N2 is the far-east exit (re-tagged from OSM's N1 above). Points lie on existing geometry.
const EXIT_LABEL_ANCHORS: { ref: string; at: LL }[] = [
  { ref: "N", at: [72.8480887, 19.0891985] },
  { ref: "N10", at: [72.8493759, 19.0893007] },
  { ref: "N9", at: [72.8512401, 19.089476] },
  { ref: "N8", at: [72.8549827, 19.0894501] },
  { ref: "N7", at: [72.8585144, 19.0894234] },
  { ref: "N6", at: [72.8607574, 19.0896655] },
  { ref: "W", at: [72.8643641, 19.0895019] },
  { ref: "E", at: [72.8690833, 19.0898382] },
  { ref: "N5", at: [72.8712139, 19.0896065] },
  { ref: "N4", at: [72.8745383, 19.0897815] },
  { ref: "N3", at: [72.878071, 19.0897] },
  { ref: "N2", at: [72.8805173, 19.0898651] },
  { ref: "S7", at: [72.8570429, 19.0866167] },
  { ref: "Q", at: [72.8660183, 19.0879732] },
];
const exits: { ref: string; p: XY }[] = EXIT_LABEL_ANCHORS.flatMap(({ ref, at }) => {
  const p = nearestOnNamedPath(ref, at);
  return p ? [{ ref, p }] : [];
});

// Separate labels for distinct sections of the long parallel/apron taxiways.
// H needs a label on the curved section north of F, not just near cargo.
const ROUTE_LABEL_ANCHORS: { ref: string; at: LL }[] = [
  { ref: "N", at: [72.8537923, 19.0901988] },
  { ref: "N", at: [72.8599026, 19.09029] },
  { ref: "N", at: [72.8645227, 19.0903589] },
  { ref: "N1", at: [72.8672751, 19.0903959] },
  { ref: "N1", at: [72.8702, 19.090435] },
  { ref: "N1", at: [72.8759, 19.090514] },
  { ref: "K1", at: [72.8586, 19.09255] },
  { ref: "K1", at: [72.8602827, 19.0954703] }, // stub next to the runway
  { ref: "K2", at: [72.8609825, 19.0946504] },
  { ref: "K3", at: [72.8623849, 19.0933528] },
  { ref: "H", at: [72.8698538, 19.0926054] },
  { ref: "H", at: [72.8744228, 19.0941958] },
  { ref: "H", at: [72.8779555, 19.0945559] },
  { ref: "H", at: [72.87943, 19.09697] },
  { ref: "F", at: [72.8754, 19.0923274] },
  { ref: "M4", at: [72.877608, 19.0918514] },
  { ref: "E1", at: [72.8728241, 19.0863748] },
  { ref: "E1", at: [72.8767545, 19.0820007] },
];
const labels: { ref: string; p: XY }[] = ROUTE_LABEL_ANCHORS.flatMap(({ ref, at }) => {
  const p = nearestOnNamedPath(ref, at);
  return p ? [{ ref, p }] : [];
});
const explicitlyLabeled = new Set([...EXIT_LABEL_ANCHORS, ...ROUTE_LABEL_ANCHORS].map(({ ref }) => ref));
const best = new Map<string, (typeof taxiways)[number]>();
for (const t of taxiways) {
  if (t.ref && !t.lane && !explicitlyLabeled.has(t.ref) && t.len > 50 && (best.get(t.ref)?.len ?? 0) < t.len) best.set(t.ref, t);
}
for (const [ref, t] of best) labels.push({ ref, p: mid(t.pts) });

// Keep taxiway labels clear of the runways: move any label that sits inside the hold-short line
// (75 m from the centreline) to the nearest point on the same taxiway that is >= 100 m out.
const segDist = (p: XY, a: XY, b: XY) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d2 = dx * dx + dy * dy;
  const f = d2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / d2)) : 0;
  return Math.hypot(p[0] - a[0] - f * dx, p[1] - a[1] - f * dy);
};
const rwDist = (q: XY) => Math.min(...runways.map((r) => segDist(q, r.pts[0], r.pts[1])));
const CLEAR = 100;
const BAR = 100; // fallback: just behind the hold-short bars (bars are at 75 m)
for (let i = labels.length - 1; i >= 0; i--) {
  const l = labels[i];
  if (rwDist(l.p) >= CLEAR) continue;
  let nearest: XY | undefined, bd = Infinity, barQ: XY | undefined, barD = Infinity, farQ: XY | undefined, farD = 0;
  for (const t of taxiways) {
    if (t.ref !== l.ref || t.lane) continue;
    for (let k = 1; k < t.pts.length; k++) {
      const a = t.pts[k - 1], b = t.pts[k], n = Math.max(1, Math.ceil(dist(a, b) / 4));
      for (let s = 0; s <= n; s++) {
        const q: XY = [a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n];
        const rd = rwDist(q), d = dist(q, l.p);
        if (rd > farD) { farD = rd; farQ = q; }
        if (rd >= BAR && rd < barD) { barD = rd; barQ = q; }
        if (d < bd && rd >= CLEAR) { bd = d; nearest = q; }
      }
    }
  }
  l.p = nearest ?? barQ ?? farQ ?? l.p;
}

const k2 = labels.find((l) => l.ref === "K2");
if (k2) k2.p = proj([72.8605617, 19.0941152]);
// hold-short bars: 75 m from the runway centreline, walking across connected ways
// (OSM splits some taxiways into short pieces, so a single way may end before 75 m)
const nl = taxiways.filter((t) => !t.lane);
const key = (p: XY) => p[0].toFixed(2) + "," + p[1].toFixed(2);
const nodes = new Map<string, { t: number; i: number }[]>();
nl.forEach((t, ti) => t.pts.forEach((p, i) => {
  const k = key(p);
  nodes.set(k, [...(nodes.get(k) ?? []), { t: ti, i }]);
}));

const holds: { p: XY; a: number }[] = [];
const addHold = (q: XY, a: number) => { if (!holds.some((h) => dist(h.p, q) < 35)) holds.push({ p: q, a }); };

for (const rw of runways) {
  const [a, b] = rw.pts, L = dist(a, b), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const off = (q: XY) => Math.abs(-(q[0] - a[0]) * uy + (q[1] - a[1]) * ux);
  const al = (q: XY) => (q[0] - a[0]) * ux + (q[1] - a[1]) * uy;

  const walk = (ti: number, j: number, st: number, seen: Set<number>, depth: number) => {
    const pts = nl[ti].pts;
    if (j + st >= 0 && j + st < pts.length && off(pts[j + st]) < off(pts[j]) - 1) return; // heading back to the runway
    for (; j + st >= 0 && j + st < pts.length; j += st) {
      const p0 = pts[j], p1 = pts[j + st];
      if (off(p1) < 75) continue;
      const k = (75 - off(p0)) / (off(p1) - off(p0) || 1);
      addHold(
        [p0[0] + (p1[0] - p0[0]) * k, p0[1] + (p1[1] - p0[1]) * k],
        (Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180) / Math.PI,
      );
      return;
    }
    if (depth > 6) return;
    for (const n of nodes.get(key(pts[j])) ?? []) { // way ended short of 75 m: continue on joined ways
      if (seen.has(n.t)) continue;
      const s2 = new Set(seen).add(n.t);
      walk(n.t, n.i, 1, s2, depth + 1);
      walk(n.t, n.i, -1, s2, depth + 1);
    }
  };

  nl.forEach((t, ti) => t.pts.forEach((q, i) => {
    if (off(q) < 22 && al(q) > -30 && al(q) < L + 30) {
      walk(ti, i, 1, new Set([ti]), 0);
      walk(ti, i, -1, new Set([ti]), 0);
    }
  }));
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

// ---- label declutter (zoom aware) -------------------------------------------------------------
// Gates 9-20 sit ~12 m apart and stand labels land on top of gate labels, so labels are thinned the way
// real charts do it: gates closer than `px` on screen collapse into one range label ("9-20"), and a stand
// label is hidden if it would touch a gate label or a higher-priority stand label.
// `mpp` = metres per screen pixel (units of this file's XY space / on-screen px at the current zoom).
const refNum = (r: string) => parseInt(r.replace(/\D/g, ""), 10);
const centroid = (ps: XY[]): XY => [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length];

function labelGates(mpp: number, px = 46): { text: string; p: XY; n: number }[] {
  const gap = px * mpp, g = gates.filter((x) => x.ref);
  const parent = g.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (dist(g[i].p, g[j].p) < gap) parent[find(i)] = find(j);
  const groups = new Map<number, typeof g>();
  g.forEach((x, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), x]));
  return [...groups.values()].map((grp) => {
    const sorted = [...grp].sort((a, b) => (refNum(a.ref) - refNum(b.ref)) || a.ref.localeCompare(b.ref));
    const text = sorted.length === 1 ? sorted[0].ref : `${sorted[0].ref}\u2013${sorted[sorted.length - 1].ref}`;
    return { text, p: centroid(grp.map((x) => x.p)), n: grp.length };
  });
}

function labelStands(mpp: number, px = 46): { ref: string; p: XY }[] {
  const gap = px * mpp, kept: { ref: string; p: XY }[] = [];
  const gateLabels = labelGates(mpp, px);
  for (const s of stands) {
    if (!s.ref) continue;
    if (gateLabels.some((g) => dist(g.p, s.p) < gap)) continue;
    if (kept.some((k) => dist(k.p, s.p) < gap)) continue;
    kept.push(s);
  }
  return kept;
}

export const AF = { holds, exits, runways, taxiways, aprons, terminals, gates, stands, labels, runwayEnds, bounds, labelGates, labelStands };

// OSM connectors that are not charted taxiways
const NOT_TWY = new Set(["LINK1"]);
export const AF_STATS = {
  taxiways: new Set(taxiways.filter((t) => t.ref && !t.lane && !NOT_TWY.has(t.ref)).map((t) => t.ref)).size,
  gates: gates.length,
  stands: stands.length,
};

const termPolys = R.terminals.map((t) => t.pts.map(proj));
const termEdges: [XY, XY][] = termPolys.flatMap((p) => p.map((q, i) => [q, p[(i + 1) % p.length]] as [XY, XY]));
const onSeg = (p: XY, a: XY, b: XY): XY => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d2 = dx * dx + dy * dy;
  const f = d2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / d2)) : 0;
  return [a[0] + f * dx, a[1] + f * dy];
};
const inside = (p: XY) => termPolys.some((poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
    if ((poly[i][1] > p[1]) !== (poly[j][1] > p[1]) && p[0] < ((poly[j][0] - poly[i][0]) * (p[1] - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) c = !c;
  return c;
});

// Gate: nose-in to the terminal wall. Stand: nose-in, facing away from the taxiway/lane it is entered from.
const wallHdg = (p: XY): number | undefined => {
  let bq: XY | undefined, ba: [XY, XY] | undefined, bd = Infinity;
  for (const e of termEdges) { const q = onSeg(p, e[0], e[1]), d = dist(p, q); if (d < bd) { bd = d; bq = q; ba = e; } }
  if (!bq || !ba || bd > 90) return undefined;
  if (bd > 3) return (hdg(p, bq) + 360) % 360;
  const ex = ba[1][0] - ba[0][0], ey = ba[1][1] - ba[0][1], L = Math.hypot(ex, ey) || 1;
  let nx = -ey / L, ny = ex / L;
  if (!inside([p[0] + nx * 10, p[1] + ny * 10])) { nx = -nx; ny = -ny; }
  return (Math.atan2(nx, -ny) * 180 / Math.PI + 360) % 360;
};
const accessOf = (p: XY) => { // nearest point on any taxiway/lane
  let q: XY = p, seg: [XY, XY] | undefined, bd = Infinity;
  for (const t of taxiways) for (let i = 1; i < t.pts.length; i++) {
    const c = onSeg(p, t.pts[i - 1], t.pts[i]), d = dist(p, c);
    if (d < bd) { bd = d; q = c; seg = [t.pts[i - 1], t.pts[i]]; }
  }
  return { q, seg, d: bd };
};
const laneHdg = (p: XY): number => {
  const { q, seg, d } = accessOf(p);
  if (!seg) return 0;
  if (d > 4) return (hdg(q, p) + 360) % 360;              // stand beside a taxiway: nose away from it
  let dx = seg[1][0] - seg[0][0], dy = seg[1][1] - seg[0][1]; // stand on a lane: point along the lane,
  let md = Infinity, q0: XY | undefined;                      // away from the nearest main taxiway
  for (const t of taxiways) if (!t.lane) for (let i = 1; i < t.pts.length; i++) {
    const c = onSeg(p, t.pts[i - 1], t.pts[i]), e = dist(p, c); if (e < md) { md = e; q0 = c; }
  }
  if (q0 && dx * (p[0] - q0[0]) + dy * (p[1] - q0[1]) < 0) { dx = -dx; dy = -dy; }
  return (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
};
const gateSet = new Set<object>(gates);
export const standHdg = (s: { p: XY }) => (gateSet.has(s) ? wallHdg(s.p) : undefined) ?? laneHdg(s.p);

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
    if (fx.status === "AT STAND" || fx.status === "PUSHBACK") return { ...fx, x: spot.p[0], y: spot.p[1], hdg: standHdg(spot), parking };
    if (fx.status === "FINAL") {
      const o = 700 + f++ * 900, p: XY = [e[0] + ux * o, e[1] + uy * o];
      return { ...fx, x: p[0], y: p[1], hdg: hdg(p, e), parking };
    }
    if (fx.status === "LINE UP" || fx.status === "TAKEOFF") {
      const p: XY = [e[0] - ux * 220, e[1] - uy * 220];
      return { ...fx, x: p[0], y: p[1], hdg: hdg(e, w), parking };
    }
    const tw = at(tx, t++ * 3);
    let h = len(tw.pts) / 2, i = 1;
    while (i < tw.pts.length - 1 && h > dist(tw.pts[i - 1], tw.pts[i])) { h -= dist(tw.pts[i - 1], tw.pts[i]); i++; }
    const a = tw.pts[i - 1], b = tw.pts[i], k = h / (dist(a, b) || 1);
    return { ...fx, x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, hdg: hdg(a, b), parking };
  });
}

// ---- parking poses + taxi routing (everything derived from gates/stands/taxiways, no per-stand data) ----
export type Pose = { x: number; y: number; hdg: number };
const spots = [...gates, ...stands];
export const parkPose = (ref: string): Pose | undefined => {
  const s = spots.find((x) => x.ref === ref);
  return s && { x: s.p[0], y: s.p[1], hdg: standHdg(s) };
};
export const randomSpot = () => spots[Math.floor(Math.random() * spots.length)]?.ref;

// Taxi graph: nodes are shared taxiway vertices; weights are metres.
const gKey = (p: XY) => p[0].toFixed(1) + "," + p[1].toFixed(1);
const gIdx = new Map<string, number>(), gP: XY[] = [], gAdj: { to: number; w: number }[][] = [];
const gNode = (p: XY) => {
  const k = gKey(p); let i = gIdx.get(k);
  if (i === undefined) { i = gP.length; gIdx.set(k, i); gP.push(p); gAdj.push([]); }
  return i;
};
for (const t of taxiways) for (let i = 1; i < t.pts.length; i++) {
  const a = gNode(t.pts[i - 1]), b = gNode(t.pts[i]), w = dist(t.pts[i - 1], t.pts[i]);
  if (a !== b) { gAdj[a].push({ to: b, w }); gAdj[b].push({ to: a, w }); }
}
const nearNode = (p: XY) => gP.reduce((m, q, i) => (dist(q, p) < dist(gP[m], p) ? i : m), 0);

const shortest = (from: number, to: number): XY[] => {
  const d = gP.map(() => Infinity), prev = gP.map(() => -1), done = gP.map(() => false);
  d[from] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < d.length; i++) if (!done[i] && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i;
    if (u < 0 || u === to) break;
    done[u] = true;
    for (const e of gAdj[u]) if (d[u] + e.w < d[e.to]) { d[e.to] = d[u] + e.w; prev[e.to] = u; }
  }
  if (d[to] === Infinity) return [];
  const out: XY[] = [];
  for (let i = to; i >= 0; i = prev[i]) out.unshift(gP[i]);
  return out;
};

/** Path from `from` (e.g. the runway exit) to a gate/stand, ending exactly on the parking pose. */
export function taxiRoute(from: XY, ref: string): { path: XY[]; pose: Pose } | undefined {
  const pose = parkPose(ref); if (!pose) return;
  const p: XY = [pose.x, pose.y], h = (pose.hdg * Math.PI) / 180;
  const pre: XY = [p[0] - Math.sin(h) * 18, p[1] + Math.cos(h) * 18]; // 18 m straight-in lead, on the parking heading
  const route = shortest(nearNode(from), nearNode(pre));
  return route.length ? { path: [...route, pre, p], pose } : undefined;
}

/** Position + heading `s` metres along a path; the last 18 m blend to the parking heading so it parks exactly aligned. */
export function poseAlong(path: XY[], s: number, finalHdg: number): Pose {
  let rem = Math.max(0, s);
  const total = len(path);
  for (let i = 1; i < path.length; i++) {
    const L = dist(path[i - 1], path[i]);
    if (rem <= L || i === path.length - 1) {
      const k = L ? Math.min(1, rem / L) : 1, a = path[i - 1], b = path[i];
      let h = hdg(a, b);
      const left = total - s;
      if (left < 18) { // ease into the stand heading
        const t = 1 - Math.max(0, left) / 18, dh = ((finalHdg - h + 540) % 360) - 180;
        h = h + dh * t;
      }
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, hdg: (h + 360) % 360 };
    }
    rem -= L;
  }
  const e = path[path.length - 1];
  return { x: e[0], y: e[1], hdg: finalHdg };
}