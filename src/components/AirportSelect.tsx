import { memo, useEffect, useRef, useState } from "react";
import { ComposableMap, Geographies, Geography, Graticule, Line, Marker, Sphere } from "react-simple-maps";
import { ChevronDown, Volume2, VolumeX } from "lucide-react";
import worldData from "world-atlas/countries-110m.json";
import { AIRPORTS, PAIRS, ap } from "../data/airports";
import { AF, AF_STATS } from "../data/airfield";
import { BRAND } from "../brand";
import { useSettings } from "../settings";
import type { Session } from "../types";
import { Layers } from "./game/AirfieldView";
import { TrafficPanel, WeatherPanel } from "./AirportStats";

const world = worldData as unknown as Parameters<typeof Geographies>[0]["geography"];

const BOM_NAME = "CHHATRAPATI SHIVAJI MAHARAJ INTL AIRPORT";
const RUNWAYS: [string, string][] = [["09-27", "3445 × 60 M"], ["14-32", "2925 × 45 M"]];

const TRAFFIC = ["LIGHT", "NORMAL", "BUSY"];
const DURATION = ["15 MIN", "30 MIN", "60 MIN", "120 MIN", "FREE"];
const DURATION_MIN = [15, 30, 60, 120, 0];
const WEATHER = ["RANDOM", "CLEAR", "RAIN", "MONSOON", "FOG"];

const panel = "border border-[#1c3b2d] bg-[#07100d]/90 backdrop-blur";

const Land = memo(function Land() {
  return (
    <>
      <Sphere id="sel-globe" fill="#07100d" stroke="#1f5a45" strokeWidth={1.5} />
      <Graticule stroke="#0f2a21" strokeWidth={0.4} />
      <Geographies geography={world}>
        {({ geographies }) =>
          geographies.map((geo) => (
            <Geography
              key={geo.rsmKey} geography={geo}
              fill={geo.properties?.name === "India" ? "#173d31" : "#0f211b"}
              stroke="#1d3a30" strokeWidth={0.5}
              style={{ default: { outline: "none" }, hover: { outline: "none" }, pressed: { outline: "none" } }}
            />
          ))
        }
      </Geographies>
    </>
  );
});

function Globe({ picked }: { picked: boolean }) {
  const bom = ap("BOM");
  const dests = PAIRS.filter((p) => p.includes("BOM")).map((p) => ap(p[0] === "BOM" ? p[1] : p[0]));
  const [hover, setHover] = useState<string | null>(null);

  return (
    <div className="absolute left-[60%] top-1/2 aspect-square h-[92vh] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_80px_rgba(80,211,168,0.18)]">
      <ComposableMap
        projection="geoOrthographic"
        projectionConfig={{ rotate: [-74, -19, 0], scale: 470 }}
        width={1000} height={1000}
        style={{ width: "100%", height: "100%" }}
      >
        <Land />

        {picked && dests.map((d) => {
          const on = hover === d.code, dim = hover && !on;
          return (
            <Line
              key={d.code} from={bom.c} to={d.c}
              stroke="#4dcea5" strokeLinecap="round"
              strokeWidth={on ? 1.4 : 0.6}
              strokeOpacity={on ? 1 : dim ? 0.08 : 0.35}
              style={{ transition: "stroke-opacity .2s, stroke-width .2s" }}
            />
          );
        })}

        {picked && dests.map((d) => {
          const on = hover === d.code;
          const west = d.c[0] < bom.c[0]; // west wale labels left side pe, overlap kam
          return (
            <Marker key={d.code} coordinates={d.c}>
              <g onMouseEnter={() => setHover(d.code)} onMouseLeave={() => setHover(null)} style={{ cursor: "pointer" }}>
                <circle r={10} fill="transparent" />
                <circle r={on ? 3.2 : 1.8} fill={on ? "#e5efeb" : "#4dcea5"} style={{ transition: "r .15s" }} />
                <text
                  x={west ? -6 : 6} y={3} textAnchor={west ? "end" : "start"}
                  fill={on ? "#e5efeb" : "#a7c7b9"} fontSize={8} fontWeight={on ? 700 : 500} letterSpacing={1}
                  stroke="#07100d" strokeWidth={2.5} style={{ paintOrder: "stroke" }}
                >
                  {d.code}
                </text>
              </g>
            </Marker>
          );
        })}

        <Marker coordinates={bom.c}>
          {picked && (
            <circle r={4} fill="none" stroke="#4dcea5" strokeWidth={1}>
              <animate attributeName="r" values="4;16" dur="2.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.6;0" dur="2.4s" repeatCount="indefinite" />
            </circle>
          )}
          <circle r={3.5} fill={picked ? "#fff" : "#030706"} stroke="#e5efeb" strokeWidth={1.5} />
          <text x={-9} y={4} textAnchor="end" fill="#e5efeb" fontSize={10} fontWeight={700} letterSpacing={1.5}>BOM</text>
        </Marker>
      </ComposableMap>
    </div>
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
                viewBox={`${AF.bounds.x} ${AF.bounds.y} ${AF.bounds.w} ${AF.bounds.h}`}
                className="h-44 flex-1 border border-[#1c3b2d] bg-[#0a1511]"
              >
                <Layers labels={false} />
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