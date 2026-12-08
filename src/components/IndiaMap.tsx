import AircraftGlyph from "./AircraftGlyph";
import { memo, useEffect, useState } from "react";
import { ComposableMap, Geographies, Geography, Graticule, Line, Marker, Sphere } from "react-simple-maps";
import worldData from "world-atlas/countries-110m.json";
import { AIRPORTS, PAIRS, ap } from "../data/airports";
import { angDist, bearing, gc, RAD, wrap, type LL } from "../lib/geo";

const world = worldData as unknown as Parameters<typeof Geographies>[0]["geography"];
const CENTER: LL = [78, 20];
const INDIA_MID: LL = [80, 22];

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const DEMO_TYPES = ["A20N", "A21N", "B738", "B38M", "A333", "A359", "B77W", "B789", "A388", "B748", "AT76"];

/* ---------- which airports are Indian ---------- */
// bounding box minus the neighbours that fall inside it
const FOREIGN = new Set(["KTM", "DAC", "CMB", "MLE", "CGP", "PBH"]);
const isIndian = (a: { code: string; c: LL }) =>
  !FOREIGN.has(a.code) && a.c[0] >= 68 && a.c[0] <= 97.5 && a.c[1] >= 6 && a.c[1] <= 37;
const INDIAN = AIRPORTS.filter(isIndian);
const INDIAN_CODES = new Set(INDIAN.map((a) => a.code));
const HUBS = ["DEL", "BOM", "BLR", "MAA", "CCU", "HYD"].filter((h) => INDIAN_CODES.has(h));

/* ---------- route network: existing pairs + extra domestic links so traffic covers all of India ---------- */
const seen = new Set<string>();
const ALL: [string, string][] = [];
const add = (f: string, g: string) => {
  if (f === g) return;
  const k = f < g ? f + g : g + f;
  if (seen.has(k)) return;
  seen.add(k);
  ALL.push([f, g]);
};
PAIRS.forEach(([f, g]) => add(f, g));
INDIAN.forEach((a) => {
  // two nearest Indian neighbours (regional links)
  INDIAN.filter((b) => b.code !== a.code)
    .map((b) => [b, angDist(a.c, b.c)] as const)
    .filter(([, d]) => d > 3)
    .sort((x, y) => x[1] - y[1])
    .slice(0, 2)
    .forEach(([b]) => add(a.code, b.code));
  // nearest metro hub (trunk link)
  const hub = HUBS.filter((h) => h !== a.code)
    .map((h) => ap(h))
    .filter((h) => angDist(a.c, h.c) > 3)
    .sort((x, y) => angDist(a.c, x.c) - angDist(a.c, y.c))[0];
  if (hub) add(a.code, hub.code);
});

const thin = <T,>(arr: T[], n: number) => (arr.length <= n ? arr : Array.from({ length: n }, (_, i) => arr[Math.floor((i * arr.length) / n)]));

// tier 0 = India<->India (hero), 1 = India<->abroad, 2 = rest of the world
const tierOf = (f: string, g: string): 0 | 1 | 2 => {
  const n = (INDIAN_CODES.has(f) ? 1 : 0) + (INDIAN_CODES.has(g) ? 1 : 0);
  return n === 2 ? 0 : n === 1 ? 1 : 2;
};
const ROUTES = [
  ...thin(ALL.filter(([f, g]) => tierOf(f, g) === 0), 46),
  ...ALL.filter(([f, g]) => tierOf(f, g) === 1),
  ...ALL.filter(([f, g]) => tierOf(f, g) === 2),
].map(([f, g]) => ({ f, g, tier: tierOf(f, g) }));

const RATE = [0.45, 0.4, 0.16]; // deg/s: India fastest, rest of world slow
const FLIGHTS = ROUTES.flatMap(({ f, g, tier }, i) => {
  const a = ap(f).c, b = ap(g).c, d = angDist(a, b);
  const n = tier === 0 && d > 14 ? 2 : 1; // long domestic trunks carry two aircraft
  return Array.from({ length: n }, (_, k) => {
    const rev = (i + k) % 2 === 1;
    return {
      a: rev ? b : a, b: rev ? a : b, tier,
      rate: RATE[tier] / d,
      off: (i * 0.381966 + k / n) % 1, // golden-ratio spacing keeps aircraft evenly spread
      type: DEMO_TYPES[(i + k) % DEMO_TYPES.length],
    };
  });
});

// slow background overflights, kept away from India so it stays readable
const AMBIENT = (() => {
  const r = rng(42);
  const out: { lon: number; lat: number; h: number; v: number; type: string }[] = [];
  while (out.length < 160) {
    const lon = -30 + r() * 150, lat = -15 + r() * 80;
    const h = r() * 360, v = 0.012 + r() * 0.03, type = DEMO_TYPES[out.length % DEMO_TYPES.length];
    if (angDist([lon, lat], INDIA_MID) < 16) continue;
    out.push({ lon, lat, h, v, type });
  }
  return out;
})();

// per-tier look
const STYLE = [
  { fill: "#ffd75e", opacity: 1, scale: 0.85 },
  { fill: "#f5c842", opacity: 0.8, scale: 0.75 },
  { fill: "#f5c842", opacity: 0.5, scale: 0.6 },
];

function Plane({ c, heading, type, opacity = 1, fill = "#f5c842", scale = 0.8 }: { c: LL; heading: number; type: string; opacity?: number; fill?: string; scale?: number }) {
  if (angDist(c, CENTER) > 82) return null;
  return (
    <Marker coordinates={c}>
      <g opacity={opacity}>
        <AircraftGlyph type={type} heading={heading} scale={scale} fill={fill} />
      </g>
    </Marker>
  );
}

const Base = memo(function Base() {
  return (
    <>
      <Sphere id="globe" fill="#07100d" stroke="#1f5a45" strokeWidth={1.5} />
      <Graticule stroke="#0f2a21" strokeWidth={0.4} />

      <Geographies geography={world}>
        {({ geographies }) =>
          geographies.map((geo) => {
            const india = geo.properties?.name === "India";
            return (
              <Geography
                key={geo.rsmKey}
                geography={geo}
                fill={india ? "#173d31" : "#0f211b"}
                stroke={india ? "#3c8b70" : "#1d3a30"}
                strokeWidth={india ? 0.9 : 0.5}
                style={{ default: { outline: "none" }, hover: { outline: "none" }, pressed: { outline: "none" } }}
              />
            );
          })
        }
      </Geographies>

      {/* routes: Indian network stands out, the rest stays faint */}
      {ROUTES.map(({ f, g, tier }) => (
        <Line
          key={f + g}
          from={ap(f).c}
          to={ap(g).c}
          stroke="#3c8b70"
          strokeWidth={[0.8, 0.6, 0.4][tier]}
          strokeOpacity={[0.45, 0.3, 0.12][tier]}
          strokeDasharray="3 5"
        />
      ))}

      {AIRPORTS.map((a) => (
        <Marker key={a.code} coordinates={a.c}>
          {a.live && (
            <circle r={4} fill="none" stroke="#50d3a8" strokeWidth={1}>
              <animate attributeName="r" from="4" to="18" dur="2s" repeatCount="indefinite" />
              <animate attributeName="opacity" from="0.7" to="0" dur="2s" repeatCount="indefinite" />
            </circle>
          )}
          <circle r={a.live ? 3.5 : a.intl ? 1.5 : 2} fill={a.live ? "#63e9ba" : "#3c8b70"} stroke={a.live ? "#a1ffda" : "none"} strokeWidth={0.6} />
          <text
            textAnchor="middle"
            y={a.live ? -12 : -7}
            fill={a.live ? "#a7f3d9" : "#5f8f7c"}
            fontSize={a.live ? 11 : 7}
            fontWeight={a.live ? 700 : 400}
            letterSpacing={1.2}
            stroke="#050c0a"
            strokeWidth={2.5}
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {a.code}
          </text>
        </Marker>
      ))}
    </>
  );
});

function Traffic() {
  const [t, setT] = useState(() => Date.now() / 1000);
  useEffect(() => {
    const id = setInterval(() => setT(Date.now() / 1000), 60);
    return () => clearInterval(id);
  }, []);

  return (
    <>
      {/* world traffic first (underneath): slow, dim, fades out over India */}
      {AMBIENT.map((p, i) => {
        const dLon = (Math.sin(p.h * RAD) * p.v) / Math.max(0.3, Math.cos(p.lat * RAD));
        const dLat = Math.cos(p.h * RAD) * p.v;
        const c: LL = [wrap(p.lon + dLon * t, -30, 120), wrap(p.lat + dLat * t, -15, 65)];
        const o = clamp((angDist(c, INDIA_MID) - 12) / 8) * 0.55;
        if (o < 0.02) return null;
        return <Plane key={`a${i}`} c={c} heading={p.h} type={p.type} opacity={o} scale={0.6} />;
      })}

      {/* scheduled flights, drawn world -> India so Indian traffic ends up on top */}
      {[2, 1, 0].flatMap((tier) =>
        FLIGHTS.map((f, i) => {
          if (f.tier !== tier) return null;
          const s = STYLE[tier];
          const p = (t * f.rate + f.off) % 1;
          const c = gc(f.a, f.b, p);
          const h = bearing(c, gc(f.a, f.b, Math.min(1, p + 0.02)));
          const fade = Math.min(1, p * 8, (1 - p) * 8); // takeoff / landing
          return <Plane key={`f${i}`} c={c} heading={h} type={f.type} opacity={s.opacity * fade} fill={s.fill} scale={s.scale} />;
        })
      )}
    </>
  );
}

export default function IndiaMap() {
  return (
    <div className="absolute right-[-12vh] top-1/2 aspect-square h-[130vh] -translate-y-1/2 drop-shadow-[0_0_60px_rgba(80,211,168,0.12)] max-md:right-[-25vw] max-md:h-[130vw]">
      <ComposableMap
        projection="geoOrthographic"
        projectionConfig={{ rotate: [-CENTER[0], -CENTER[1] + 2, 0], scale: 500 }}
        width={1000}
        height={1000}
        style={{ width: "100%", height: "100%" }}
      >
        <Base />
        <Traffic />
      </ComposableMap>
    </div>
  );
}