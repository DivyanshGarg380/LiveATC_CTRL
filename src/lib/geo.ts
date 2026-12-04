export type LL = [number, number];
export const RAD = Math.PI / 180;
const clamp = (x: number) => Math.min(1, Math.max(-1, x));

export const PLANE_PATH =
  "M0,-6 L1.2,-1.5 L6,1 L6,2.2 L1.2,0.8 L0.8,4 L2.4,5.2 L2.4,6 L0,5.4 L-2.4,6 L-2.4,5.2 L-0.8,4 L-1.2,0.8 L-6,2.2 L-6,1 L-1.2,-1.5 Z";

/** top-down airliner, nose up, about 20 units long: fuselage, swept wings, tailplane and two engines */
export const PLANE_TOP =
  "M0,-10 C1,-10 1.7,-8.2 1.7,-5.5 L1.7,-2.6 L9.6,2.6 L9.6,4.1 L1.7,2.4 L1.5,6.4 L4.3,8.5 L4.3,9.8 L0.7,8.8 L0,10 L-0.7,8.8 L-4.3,9.8 L-4.3,8.5 L-1.5,6.4 L-1.7,2.4 L-9.6,4.1 L-9.6,2.6 L-1.7,-2.6 L-1.7,-5.5 C-1.7,-8.2 -1,-10 0,-10 Z M3.9,0.2 h1.5 v3.4 h-1.5 Z M-5.4,0.2 h1.5 v3.4 h-1.5 Z";

export const angDist = ([a, b]: LL, [c, d]: LL) =>
  Math.acos(clamp(Math.sin(b * RAD) * Math.sin(d * RAD) + Math.cos(b * RAD) * Math.cos(d * RAD) * Math.cos((a - c) * RAD))) / RAD;

const vec = ([lon, lat]: LL): [number, number, number] => {
  const x = lon * RAD, y = lat * RAD;
  return [Math.cos(y) * Math.cos(x), Math.cos(y) * Math.sin(x), Math.sin(y)];
};

/** point at fraction t along the great circle a -> b */
export const gc = (a: LL, b: LL, t: number): LL => {
  const d = angDist(a, b) * RAD;
  if (d < 1e-6) return a;
  const va = vec(a), vb = vec(b), s = Math.sin(d);
  const k1 = Math.sin((1 - t) * d) / s, k2 = Math.sin(t * d) / s;
  const v = va.map((x, i) => k1 * x + k2 * vb[i]);
  return [Math.atan2(v[1], v[0]) / RAD, Math.asin(v[2]) / RAD];
};

export const bearing = (a: LL, b: LL) => {
  const dl = (b[0] - a[0]) * RAD, p1 = a[1] * RAD, p2 = b[1] * RAD;
  return Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / RAD;
};

export const wrap = (x: number, min: number, max: number) => min + ((((x - min) % (max - min)) + (max - min)) % (max - min));