import { memo, useEffect, useState } from "react";
import { ComposableMap, Geographies, Geography, Graticule, Line, Marker, Sphere } from "react-simple-maps";
import worldData from "world-atlas/countries-110m.json";
import { AIRPORTS, PAIRS, ap } from "../data/airports";
import { angDist, bearing, gc, PLANE_PATH, RAD, wrap, type LL } from "../lib/geo";

const world = worldData as unknown as Parameters<typeof Geographies>[0]["geography"];
const CENTER: LL = [78, 20];

const rng = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

// scheduled flights: 2 per BOM route, 1 elsewhere
const FLIGHTS = PAIRS.flatMap(([f, g], i) => {
  const a = ap(f).c, b = ap(g).c, d = angDist(a, b);
  const bom = f === "BOM" || g === "BOM";
  const n = bom ? 2 : 1;
  return Array.from({ length: n }, (_, k) => {
    const rev = (i + k) % 2 === 1;
    return { a: rev ? b : a, b: rev ? a : b, rate: 0.45 / d, off: (k / n + i * 0.137) % 1, bom };
  });
});

// background traffic (overflights)
const AMBIENT = (() => {
  const r = rng(42);
  return Array.from({ length: 50 }, () => ({
    lon: -30 + r() * 150, lat: -15 + r() * 80, h: r() * 360, v: 0.05 + r() * 0.12, s: 0.5 + r() * 0.5,
  }));
})();

function Plane({ c, heading, scale = 1, opacity = 1, fill = "#f5c842" }: { c: LL; heading: number; scale?: number; opacity?: number; fill?: string }) {
  if (angDist(c, CENTER) > 82) return null;
  return (
    <Marker coordinates={c}>
      <g transform={`rotate(${heading}) scale(${scale})`} opacity={opacity}>
        <path d={PLANE_PATH} fill={fill} />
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

      {PAIRS.map(([f, g]) => {
        const bom = f === "BOM" || g === "BOM";
        return (
          <Line key={f + g} from={ap(f).c} to={ap(g).c} stroke="#3c8b70" strokeWidth={bom ? 0.8 : 0.5} strokeOpacity={bom ? 0.5 : 0.22} strokeDasharray="3 5" />
        );
      })}

      {AIRPORTS.map((a) => (
        <Marker key={a.code} coordinates={a.c}>
          {a.live && (
            <circle r={4} fill="none" stroke="#50d3a8" strokeWidth={1}>
              <animate attributeName="r" from="4" to="18" dur="2s" repeatCount="indefinite" />
              <animate attributeName="opacity" from="0.7" to="0" dur="2s" repeatCount="indefinite" />
            </circle>
          )}
          <circle r={a.live ? 3.5 : a.intl ? 1.5 : 2} fill={a.live ? "#63e9ba" : "#3c8b70"} stroke={a.live ? "#a1ffda" : "none"} strokeWidth={0.6} />
          <text textAnchor="middle" y={a.live ? -12 : -7} fill={a.live ? "#a7f3d9" : "#5f8f7c"} fontSize={a.live ? 11 : 7} fontWeight={a.live ? 700 : 400} letterSpacing={1.2}>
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
      {AMBIENT.map((p, i) => {
        const dLon = (Math.sin(p.h * RAD) * p.v) / Math.max(0.3, Math.cos(p.lat * RAD));
        const dLat = Math.cos(p.h * RAD) * p.v;
        const c: LL = [wrap(p.lon + dLon * t, -30, 120), wrap(p.lat + dLat * t, -15, 65)];
        return <Plane key={i} c={c} heading={p.h} scale={p.s} opacity={0.6} />;
      })}

      {FLIGHTS.map((f, i) => {
        const p = (t * f.rate + f.off) % 1;
        const c = gc(f.a, f.b, p);
        const h = bearing(c, gc(f.a, f.b, Math.min(1, p + 0.02)));
        const fade = Math.min(1, p * 10, (1 - p) * 10); // takeoff / landing
        return <Plane key={i} c={c} heading={h} scale={f.bom ? 1.4 : 1.1} opacity={(f.bom ? 1 : 0.85) * fade} fill={f.bom ? "#ffd75e" : "#f5c842"} />;
      })}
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