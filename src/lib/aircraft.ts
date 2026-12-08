export type AircraftFamily = 'regional' | 'ga' | 'biz' | 'a320' | 'b737' | 'a330' | 'a350' | 'a380' | 'b747' | 'b767' | 'b777' | 'b787';
export type AircraftProfile = Readonly<{
  family: AircraftFamily; length: number; span: number; engines: 2 | 4;
  size: 'small' | 'medium' | 'large'; path: string; pixels: number;
}>;

const bodyWidths: Record<AircraftFamily, number> = {
  regional: 2.9, ga: 1.5, biz: 2.3, a320: 3.95, b737: 3.76, a330: 5.64, a350: 5.94,
  a380: 7.14, b747: 6.5, b767: 5.03, b777: 6.2, b787: 5.77,
};

function a380Silhouette(): string {
  let d = `M0 -36.365
    C1.5 -36.365 3.1 -32.9 3.45 -29.5
    Q3.57 -27.5 3.57 -24 L3.57 -18.695
    Q5 -17.4 7.2 -14.5
    L36.9 8.3 Q38.5 10 39.2 11.7
    L39.875 15.7 L38.4 15.2
    L25.1 8.1 L13.5 2.4 L5.2 0.6 L3.57 6.7
    L3.57 15 Q3.3 19 2.1 21.2
    L14.1 31.5 Q15 32.9 15.2 35.8
    L11.6 34.9 L1.15 28.1 L0.65 33.8 L0 36.365
    L-0.65 33.8 L-1.15 28.1 L-11.6 34.9
    L-15.2 35.8 Q-15 32.9 -14.1 31.5
    L-2.1 21.2 Q-3.3 19 -3.57 15
    L-3.57 6.7 L-5.2 0.6 L-13.5 2.4 L-25.1 8.1
    L-38.4 15.2 L-39.875 15.7 L-39.2 11.7
    Q-38.5 10 -36.9 8.3 L-7.2 -14.5
    Q-5 -17.4 -3.57 -18.695 L-3.57 -24
    Q-3.57 -27.5 -3.45 -29.5
    C-3.1 -32.9 -1.5 -36.365 0 -36.365 Z`;
  for (const [offset, front] of [[14.75, -14.135], [25.97, -6.425]]) {
    for (const side of [-1, 1]) {
      const x = side * offset;
      // Rounded inlet, parallel nacelle sides, tapered exhaust; clockwise.
      d += ` M${x - 1.85} ${front + .35}
        Q${x} ${front - .35} ${x + 1.85} ${front + .35}
        L${x + 1.85} ${front + 4.7} L${x + 1.2} ${front + 6.2}
        L${x - 1.2} ${front + 6.2} L${x - 1.85} ${front + 4.7} Z`;
    }
  }
  return d.replace(/\s+/g, ' ');
}

function silhouette(family: AircraftFamily, length: number, span: number, engines: 2 | 4): string {
  if (family === 'a380') return a380Silhouette();
  const b = bodyWidths[family] / 2, w = span / 2, n = -length / 2, t = length / 2;
  const prop = family === 'regional' || family === 'ga';
  // Forward wing shoulders avoid the thin, extended forebody of the old icon.
  const root = -length * (prop ? .10 : family === 'b747' ? .25 : .22);
  const tip = length * (prop ? -.06 : .09);
  const trailing = length * (prop ? .05 : -.035);
  const tail = span * (prop ? .15 : .17);
  // One symmetric perimeter, clockwise, north-facing at zero degrees.
  let d = `M0 ${n} C${b * .6} ${n} ${b} ${n + length * .045} ${b} ${n + length * .10}
    L${b} ${root} L${w} ${tip} L${w} ${tip + length * .025}
    L${b} ${trailing} L${b * .65} ${length * .33}
    L${tail} ${length * .44} L${tail} ${length * .475}
    L${b * .35} ${length * .44} L0 ${t}
    L${-b * .35} ${length * .44} L${-tail} ${length * .475} L${-tail} ${length * .44}
    L${-b * .65} ${length * .33} L${-b} ${trailing}
    L${-w} ${tip + length * .025} L${-w} ${tip} L${-b} ${root}
    L${-b} ${n + length * .10} C${-b} ${n + length * .045} ${-b * .6} ${n} 0 ${n} Z`;
  // Engines project ahead of the leading edge, so they remain visible at map size.
  for (const fraction of engines === 4 ? [.36, .64] : [.4]) {
    for (const side of [-1, 1]) {
      const x = side * w * fraction;
      const y = root + (tip - root) * ((Math.abs(x) - b) / (w - b));
      const ew = b * (engines === 4 ? .52 : .72), eh = length * (prop ? .15 : .09);
      d += ` M${x - ew / 2} ${y - eh * .65} Q${x} ${y - eh * .9} ${x + ew / 2} ${y - eh * .65} V${y + eh * .45} H${x - ew / 2} Z`;
      if (prop) d += ` M${x - ew * 1.6} ${y - eh * .55} h${ew * 3.2} v${ew * .35} h${-ew * 3.2} Z`;
    }
  }
  return d.replace(/\s+/g, ' ');
}

function profile(family: AircraftFamily, length: number, span: number): AircraftProfile {
  const engines = family === 'a380' || family === 'b747' ? 4 : 2;
  const size = family === 'regional' || family === 'ga' || family === 'biz' ? 'small' : family === 'a320' || family === 'b737' ? 'medium' : 'large';
  return Object.freeze({ family, length, span, engines, size,
    path: silhouette(family, length, span, engines),
    // 9 px regional, ~12–14 px narrowbody, ~17–22 px widebody.
    // Both axes use the same scale: never stretch wings independently.
    pixels: Math.min(22, Math.max(9, 4 + Math.max(length, span) * .225)),
  });
}

export const AIRCRAFT: Readonly<Record<string, AircraftProfile>> = Object.freeze({
  AT76: profile('regional', 27.17, 27.05), DH8D: profile('regional', 32.84, 28.42), DH8C: profile('regional', 25.7, 27.4),
  BE99: profile('ga', 13.6, 14), GLF6: profile('biz', 29.4, 30.4), CL35: profile('biz', 21, 19.6), E190: profile('b737', 36.2, 28.7),
  A319: profile('a320', 33.84, 35.8), A19N: profile('a320', 33.84, 35.8),
  A320: profile('a320', 37.57, 35.8), A20N: profile('a320', 37.57, 35.8),
  A321: profile('a320', 44.51, 35.8), A21N: profile('a320', 44.51, 35.8),
  B737: profile('b737', 33.6, 35.8), B738: profile('b737', 39.5, 35.8), B739: profile('b737', 42.1, 35.8),
  B37M: profile('b737', 35.6, 35.9), B38M: profile('b737', 39.5, 35.9),
  B39M: profile('b737', 42.1, 35.9), B3XM: profile('b737', 43.8, 35.9),
  A332: profile('a330', 58.82, 60.3), A333: profile('a330', 63.66, 60.3),
  A338: profile('a330', 58.82, 64), A339: profile('a330', 63.66, 64),
  A359: profile('a350', 66.8, 64.75), A35K: profile('a350', 73.78, 64.75),
  A388: profile('a380', 72.73, 79.75),
  B744: profile('b747', 70.7, 64.4), B748: profile('b747', 76.4, 68.4),
  B763: profile('b767', 54.94, 47.57),
  B772: profile('b777', 63.7, 60.9), B77L: profile('b777', 63.7, 64.8), B77W: profile('b777', 73.9, 64.8),
  B788: profile('b787', 56.7, 60.1), B789: profile('b787', 62.8, 60.1), B78X: profile('b787', 68.3, 60.1),
});

// Family-only names explicitly use a representative variant. ICAO B737 means 737-700.
const ALIASES: Readonly<Record<string, string>> = Object.freeze({
  A330: 'A333', A350: 'A359', A380: 'A388', B747: 'B748', B767: 'B763', B777: 'B77W', B787: 'B789',
});
export function aircraftProfile(type: string): AircraftProfile | undefined {
  const code = type.trim().toUpperCase();
  const key = Object.prototype.hasOwnProperty.call(ALIASES, code) ? ALIASES[code] : code;
  return Object.prototype.hasOwnProperty.call(AIRCRAFT, key) ? AIRCRAFT[key] : undefined;
}
// Smallest on-screen size (px, longest dimension) for the true-to-scale airfield view.
// Zoomed out, every aircraft stays readable and keeps its size class; zoomed in, it is drawn at real metres.
const MIN_PX = { small: 8, medium: 11, large: 14 } as const;
export function aircraftSymbol(type: string) {
  const p = aircraftProfile(type);
  // Unknown type is a neutral directional marker, not an invented aircraft identity.
  return p ? { path: p.path, scale: p.pixels / Math.max(p.length, p.span), pixels: p.pixels,
      meters: Math.max(p.length, p.span), length: p.length, minPx: MIN_PX[p.size] }
    : { path: 'M0 -5 L3 3 L0 1 L-3 3 Z', scale: 1, pixels: 10, meters: 8, length: 8, minPx: 14 };
}
/** Path units are metres. Factor to draw an aircraft true-to-scale, but never below its minimum pixel size (u = metres per pixel). */
export function groundScale(type: string, u: number) {
  const s = aircraftSymbol(type);
  return Math.max(1, (s.minPx * u) / s.meters);
}
/** Half-size of the drawn aircraft in world metres: for hit targets, selection rings and label offsets. */
export function groundRadius(type: string, u: number) {
  return (groundScale(type, u) * aircraftSymbol(type).meters) / 2;
}