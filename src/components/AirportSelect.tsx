import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ComposableMap, Geographies, Geography, Graticule, Line, Marker, Sphere } from "react-simple-maps";
import { ChevronDown, Volume2, VolumeX } from "lucide-react";
import worldData from "world-atlas/countries-50m.json";
import { AIRPORTS, PAIRS, ap } from "../data/airports";
import { AF, AF_STATS } from "../data/airfield";
import { BRAND } from "../brand";
import { useSettings } from "../settings";
import type { Session } from "../types";
import { Layers } from "./game/AirfieldView";
import { TrafficPanel, WeatherPanel } from "./AirportStats";
import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import w110 from "world-atlas/countries-110m.json";

const BOM_NAME = "CHHATRAPATI SHIVAJI MAHARAJ INTL AIRPORT";
const RUNWAYS: [string, string][] = [["09-27", "3445 × 60 M"], ["14-32", "2925 × 45 M"]];

const TRAFFIC = ["LIGHT", "NORMAL", "BUSY"];
const DURATION = ["15 MIN", "30 MIN", "60 MIN", "120 MIN", "FREE"];
const DURATION_MIN = [15, 30, 60, 120, 0];
const WEATHER = ["RANDOM", "CLEAR", "RAIN", "MONSOON", "FOG"];

const panel = "border border-[#1c3b2d] bg-[#07100d]/90 backdrop-blur";

/* eslint-disable @typescript-eslint/no-explicit-any */
const split = (topo: any) => {
  const fs = (feature(topo, topo.objects.countries) as any).features as any[];
  const fc = (f: any[]) => ({ type: "FeatureCollection", features: f }) as any;
  return {
    india: fc(fs.filter((f) => f.properties?.name === "India")),
    rest: fc(fs.filter((f) => f.properties?.name !== "India")),
  };
};
type Land = ReturnType<typeof split>;
const LOW = split(w110);
const GRAT = geoGraticule10();
const SPHERE = { type: "Sphere" } as any;

type View = { r: [number, number, number]; s: number };
const HOME: View = { r: [-78, -20, 0], s: 470 };
const ZOOM: View = { r: [-76.5, -20, -9], s: 1100 }; // [lon, lat, tilt], scale
const DUR = 1600;
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

function drawGlobe(ctx: CanvasRenderingContext2D, proj: any, w: number, h: number, dpr: number, land: Land) {
  const path = geoPath(proj, ctx);
  const R = proj.scale() as number;
  const [cx, cy] = proj.translate() as [number, number];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  if (R < h * 0.6) { ctx.shadowColor = "rgba(80,211,168,0.22)"; ctx.shadowBlur = 60; } // glow sirf jab globe poora dikhe
  ctx.fillStyle = "#07100d";
  ctx.beginPath(); path(SPHERE); ctx.fill();
  ctx.restore();

  ctx.beginPath(); path(GRAT); ctx.strokeStyle = "#0f2a21"; ctx.lineWidth = 0.4; ctx.stroke();

  ctx.strokeStyle = "#1d3a30"; ctx.lineWidth = 0.5;
  ctx.beginPath(); path(land.rest); ctx.fillStyle = "#0f211b"; ctx.fill(); ctx.stroke();
  ctx.beginPath(); path(land.india); ctx.fillStyle = "#173d31"; ctx.fill(); ctx.stroke();

  const g = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R); // soft atmosphere edge
  g.addColorStop(0, "rgba(77,206,165,0)"); g.addColorStop(1, "rgba(77,206,165,0.10)");
  ctx.fillStyle = g; ctx.beginPath(); path(SPHERE); ctx.fill();

  ctx.beginPath(); path(SPHERE); ctx.strokeStyle = "#1f5a45"; ctx.lineWidth = 1.5; ctx.stroke();
}

function Globe({ picked }: { picked: boolean }) {
  const bom = ap("BOM");
  const dests = useMemo(() => PAIRS.filter((p) => p.includes("BOM")).map((p) => ap(p[0] === "BOM" ? p[1] : p[0])), []);
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [v, setV] = useState<View>(HOME);
  const [ready, setReady] = useState(false);
  const [hi, setHi] = useState<Land | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const vRef = useRef(v);
  vRef.current = v;

  useLayoutEffect(() => {
    const el = box.current!;
    const m = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 50m map lazy load, zoom ke baad crisp coastlines
  useEffect(() => {
    if (picked) import("world-atlas/countries-50m.json").then((m: any) => setHi(split(m.default ?? m)));
  }, [picked]);

  useEffect(() => {
    if (!picked) return;
    setReady(false);
    const from = vRef.current, to = ZOOM, t0 = performance.now();
    let id = 0;
    const step = (now: number) => {
      const raw = Math.min(1, (now - t0) / DUR), k = ease(raw);
      setV({
        r: [0, 1, 2].map((i) => from.r[i] + (to.r[i] - from.r[i]) * k) as [number, number, number],
        s: from.s * Math.pow(to.s / from.s, k),
      });
      if (raw < 1) id = requestAnimationFrame(step);
      else setReady(true);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [picked]);

  const proj = useMemo(() => {
    const k = (size.h * 0.92) / 1000;
    return geoOrthographic().rotate(v.r).scale(v.s * k).translate([size.w * 0.6, size.h / 2]).clipAngle(90).precision(0.5);
  }, [v, size]);

  useLayoutEffect(() => {
    const c = cv.current;
    if (!c || !size.w) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (c.width !== Math.round(size.w * dpr)) { c.width = Math.round(size.w * dpr); c.height = Math.round(size.h * dpr); }
    drawGlobe(c.getContext("2d")!, proj, size.w, size.h, dpr, ready && hi ? hi : LOW);
  }, [proj, size, ready, hi]);

  const gp = geoPath(proj);
  const center: [number, number] = [-v.r[0], -v.r[1]];
  const vis = (p: [number, number]) => geoDistance(p, center) < Math.PI / 2 - 0.03;
  const xy = (p: [number, number]) => proj(p) as [number, number];
  const [bx, by] = xy(bom.c);

  return (
    <div ref={box} className="absolute inset-0">
      <canvas ref={cv} className="absolute inset-0 h-full w-full" />
      <svg className="pointer-events-none absolute inset-0 h-full w-full">
        <g style={{ opacity: ready ? 1 : 0, transition: "opacity .7s ease-out" }}>
          {ready && picked && dests.map((d) => {
            const on = hover === d.code, dim = hover && !on;
            return (
              <path
                key={d.code} d={gp({ type: "LineString", coordinates: [bom.c, d.c] } as any) ?? ""}
                fill="none" stroke="#4dcea5" strokeLinecap="round"
                strokeWidth={on ? 1.5 : 0.7} strokeOpacity={on ? 1 : dim ? 0.08 : 0.35}
                style={{ transition: "stroke-opacity .2s, stroke-width .2s" }}
              />
            );
          })}
          {ready && picked && dests.filter((d) => vis(d.c)).map((d) => {
            const [x, y] = xy(d.c);
            const on = hover === d.code, west = d.c[0] < bom.c[0];
            return (
              <g key={d.code} transform={`translate(${x} ${y})`} pointerEvents="auto" style={{ cursor: "pointer" }}
                onMouseEnter={() => setHover(d.code)} onMouseLeave={() => setHover(null)}>
                <circle r={12} fill="transparent" />
                <circle r={on ? 3.5 : 2.2} fill={on ? "#e5efeb" : "#4dcea5"} style={{ transition: "r .15s" }} />
                <text x={west ? -8 : 8} y={3.5} textAnchor={west ? "end" : "start"} fontSize={10} letterSpacing={1}
                  fontWeight={on ? 700 : 500} fill={on ? "#e5efeb" : "#a7c7b9"} stroke="#07100d" strokeWidth={3} style={{ paintOrder: "stroke" }}>
                  {d.code}
                </text>
              </g>
            );
          })}
        </g>

        {vis(bom.c) && (
          <g transform={`translate(${bx} ${by})`}>
            {picked && (
              <circle r={5} fill="none" stroke="#4dcea5" strokeWidth={1}>
                <animate attributeName="r" values="5;20" dur="2.4s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.6;0" dur="2.4s" repeatCount="indefinite" />
              </circle>
            )}
            <circle r={4.5} fill={picked ? "#fff" : "#030706"} stroke="#e5efeb" strokeWidth={1.5} />
            <text x={-11} y={4} textAnchor="end" fontSize={12} fontWeight={700} letterSpacing={1.5} fill="#e5efeb" stroke="#07100d" strokeWidth={3} style={{ paintOrder: "stroke" }}>BOM</text>
          </g>
        )}
      </svg>
    </div>
  );
}

// preview svg ~260x176px, bounds metres mein hain, to k = metres per pixel
const KPX = Math.max(AF.bounds.w / 260, AF.bounds.h / 176);
const VB_PAD = 14 * KPX; // numbers runway ke end se bahar hain, crop na hon

function RunwayNums() {
  return (
    <g
      textAnchor="middle" dominantBaseline="central" fill="#e5efeb" fontWeight={700}
      fontSize={9 * KPX} letterSpacing={0.4 * KPX}
      stroke="#0a1511" strokeWidth={1.6 * KPX} style={{ paintOrder: "stroke" }}
    >
      {AF.runwayEnds.map((r, i) => {
        const h = ((parseInt(r.label) || 0) * 10 * Math.PI) / 180, off = 8 * KPX;
        return (
          <text key={i} x={r.p[0] - Math.sin(h) * off} y={r.p[1] + Math.cos(h) * off}>
            {r.label}
          </text>
        );
      })}
    </g>
  );
}

function Step({ label, opts, i, set }: { label: string; opts: string[]; i: number; set: (i: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const max = opts.length - 1;
  const pos = (drag ?? i / max) * 100;

  const move = (e: React.PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    setDrag(p);
    const n = Math.round(p * max);
    if (n !== i) set(n);
  };
  const ease = drag === null ? "transition-[left,width] duration-200 ease-out" : "";

  return (
    <div className="select-none border border-[#1c3b2d] bg-[#0a1511] px-4 py-3">
      <div className="flex justify-between text-[11px] font-bold tracking-[0.2em]">
        <span className="text-[#c4d4cc]">{label}</span>
        <span className="text-[#e5efeb]">{opts[i]}</span>
      </div>
      <div
        ref={track}
        role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={i}
        className="relative mx-1.5 mb-1 mt-4 h-4 cursor-pointer touch-none outline-none"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
        onPointerMove={(e) => drag !== null && move(e)}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") set(Math.min(max, i + 1));
          if (e.key === "ArrowLeft") set(Math.max(0, i - 1));
        }}
      >
        <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-[#1c3b2d]" />
        <div className={`absolute left-0 top-1/2 h-[3px] -translate-y-1/2 bg-mint ${ease}`} style={{ width: `${pos}%` }} />
        {opts.map((_, k) => (
          <i key={k} className="absolute top-1/2 h-1.5 w-px -translate-y-1/2 bg-[#2a4a3c]" style={{ left: `${(k / max) * 100}%` }} />
        ))}
        <div
          className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mint shadow-[0_0_0_4px_rgba(77,206,165,0.15)] ${ease} ${drag !== null ? "scale-110" : ""}`}
          style={{ left: `${pos}%` }}
        />
      </div>
    </div>
  );
}

export default function AirportSelect({ onBack, onStart }: { onBack: () => void; onStart: (s: Session) => void }) {
  const { s, set } = useSettings();
  const [pick, setPick] = useState<string | null>(null);
  const [traffic, setTraffic] = useState(1);
  const [duration, setDuration] = useState(2);
  const [weather, setWeather] = useState(0);
  const airport = pick ? ap(pick) : null;

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onBack();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onBack]);

  const start = (sandbox: boolean) =>
    airport && onStart({ airport, duration: DURATION_MIN[duration], weather: WEATHER[weather], traffic: TRAFFIC[traffic], sandbox });

  const stats: [string, string | number][] = [
    ["TAXIWAYS", AF_STATS.taxiways], ["GATES", AF_STATS.gates], ["STANDS", AF_STATS.stands], ["ELEV", "39 FT"],
  ];

  return (
    <div className="relative h-screen overflow-hidden bg-[#030706]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_60%_50%,rgba(21,75,53,0.28),transparent_60%)]" />
      <Globe picked={!!pick} />

      <header className="absolute inset-x-0 top-0 z-20 flex h-8 items-center justify-between border-b border-[#10251c] bg-[#050a08] px-3 text-[10px] tracking-[0.2em]">
        <div className="flex items-center gap-4">
          <span className="border border-[#f1f4f2] px-1.5 text-[11px] font-bold text-[#f1f4f2]">{BRAND.a} {BRAND.b}</span>
          <span className="text-mint">Version 0.1.0 (IN DEVELOPMENT)</span>
        </div>
        <div className="flex items-center gap-4 text-[#9bafa6]">
          <button onClick={onBack} className="hover:text-mint">BACK</button>
          <button onClick={() => set({ mute: !s.mute })} aria-label="Toggle sound" className="hover:text-mint">
            {s.mute ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
        </div>
      </header>

      <section className={`absolute left-2.5 top-10 z-10 pop-in w-[400px] p-2 ${panel}`}>
        {AIRPORTS.filter((a) => a.live).map((a) => (
          <button
            key={a.code}
            onClick={() => setPick(a.code)}
            className={`flex w-full items-center gap-5 border px-3 py-3 text-left transition hover:bg-[#10251c] ${pick === a.code ? "border-mint" : "border-transparent"}`}
          >
            <span className={`w-14 text-xl font-medium tracking-wide ${pick === a.code ? "text-white" : "text-mint"}`}>{a.code}</span>
            <span>
              <span className="block text-sm text-[#e5efeb]">Chhatrapati Shivaji Maharaj International Airport</span>
              <span className="block text-[10px] tracking-[0.2em] text-[#6d9582]">MUMBAI, INDIA</span>
            </span>
          </button>
        ))}
      </section>

      <section className={`absolute bottom-2.5 pop-in left-2.5 z-10 w-[400px] space-y-3 p-3 ${panel}`} style={{ animationDelay: "80ms" }}>
        <Step label="TRAFFIC" opts={TRAFFIC} i={traffic} set={setTraffic} />
        <Step label="DURATION" opts={DURATION} i={duration} set={setDuration} />
        <Step label="WEATHER" opts={WEATHER} i={weather} set={setWeather} />
        <div className="flex items-center justify-between pt-1">
          <button
            disabled={!airport}
            onClick={() => start(false)}
            className="bg-mint px-10 py-3 text-lg tracking-[0.35em] text-[#03110c] transition hover:bg-[#72e5bf] disabled:cursor-not-allowed disabled:bg-[#10251c] disabled:text-[#3c5a4d]"
          >
            START
          </button>
          <button disabled={!airport} onClick={() => start(true)} className="px-6 text-xs font-bold tracking-[0.25em] text-[#9bafa6] hover:text-mint disabled:text-[#3c5a4d]">
            SANDBOX
          </button>
        </div>
      </section>

      {airport && (
        <aside className="absolute right-2.5 pop-in top-10 z-10 max-h-[calc(100vh-3.25rem)] w-[min(420px,28vw)] min-w-[300px] space-y-2 overflow-y-auto" style={{ animationDelay: "150ms" }} key={airport.code}>
          <div className={`p-3 ${panel}`}>
            <div className="mb-3 flex items-start justify-between">
              <h3 className="text-xs font-bold tracking-[0.1em] text-[#e5efeb]">
                <span className="mr-1 text-mint">{airport.code}/{airport.icao}</span> {BOM_NAME}
              </h3>
              <div className="ml-3 flex h-[26px] w-10 shrink-0 flex-col overflow-hidden border border-[#1c3b2d]">
                <i className="flex-1 bg-[#ff9933]" /><i className="flex-1 bg-white" /><i className="flex-1 bg-[#138808]" />
              </div>
            </div>
            <div className="flex gap-3">
              <svg
                viewBox={`${AF.bounds.x - VB_PAD} ${AF.bounds.y - VB_PAD} ${AF.bounds.w + VB_PAD * 2} ${AF.bounds.h + VB_PAD * 2}`}
                className="h-44 flex-1 border border-[#1c3b2d] bg-[#0a1511]"
              >
                <Layers labels={false} />
                <RunwayNums />
              </svg>
              <div className="flex w-32 flex-col justify-between">
                <div className="grid grid-cols-2 gap-y-3">
                  {stats.map(([k, v]) => (
                    <div key={k}>
                      <div className="text-sm font-bold text-[#e5efeb]">{v}</div>
                      <div className="text-[9px] tracking-[0.2em] text-[#6d9582]">{k}</div>
                    </div>
                  ))}
                </div>
                <div className="space-y-1 text-[10px] text-mint">
                  {RUNWAYS.map(([r, d]) => (
                    <div key={r} className="flex justify-between"><span>{r}</span><span className="text-[#9bafa6]">{d}</span></div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <TrafficPanel />
          <WeatherPanel />
        </aside>
      )}
    </div>
  );
}