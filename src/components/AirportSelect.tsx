import { memo, useEffect, useState } from "react";
import { ComposableMap, Geographies, Geography, Graticule, Line, Marker, Sphere } from "react-simple-maps";
import { ChevronDown, Volume2, VolumeX } from "lucide-react";
import worldData from "world-atlas/countries-110m.json";
import { AIRPORTS, PAIRS, ap } from "../data/airports";
import { BRAND } from "../brand";
import { useSettings } from "../settings";
import type { Session } from "../types";

const world = worldData as unknown as Parameters<typeof Geographies>[0]["geography"];

// TODO: verify taxiway/gate/stand counts against real data
const BOM_INFO = {
  name: "CHHATRAPATI SHIVAJI MAHARAJ INTL AIRPORT",
  stats: [["TAXIWAYS", "—"], ["GATES", "—"], ["STANDS", "—"], ["ELEV", "39 FT"]],
  runways: [["09-27", "3445 × 60 M"], ["14-32", "2925 × 45 M"]],
};

const TRAFFIC = ["LIGHT", "NORMAL", "BUSY"];
const DURATION = ["15 MIN", "30 MIN", "60 MIN", "120 MIN", "FREE"];
const DURATION_MIN = [15, 30, 60, 120, 0];
const WEATHER = ["RANDOM", "CLEAR", "RAIN", "MONSOON", "FOG"];

const panel = "border border-[#1c3b2d] bg-[#07100d]/90 backdrop-blur";

const Globe = memo(function Globe({ picked }: { picked: boolean }) {
  const bom = ap("BOM");
  const dests = PAIRS.filter((p) => p.includes("BOM")).map((p) => ap(p[0] === "BOM" ? p[1] : p[0]));
  return (
    <div className="absolute left-[60%] top-1/2 aspect-square h-[92vh] -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_80px_rgba(80,211,168,0.18)]">
      <ComposableMap
        projection="geoOrthographic"
        projectionConfig={{ rotate: picked ? [-74, -19, 0] : [-78, -20, 0], scale: 470 }}
        width={1000}
        height={1000}
        style={{ width: "100%", height: "100%" }}
      >
        <Sphere id="sel-globe" fill="#07100d" stroke="#1f5a45" strokeWidth={1.5} />
        <Graticule stroke="#0f2a21" strokeWidth={0.4} />
        <Geographies geography={world}>
          {({ geographies }) =>
            geographies.map((geo) => (
              <Geography
                key={geo.rsmKey}
                geography={geo}
                fill={geo.properties?.name === "India" ? "#173d31" : "#0f211b"}
                stroke="#1d3a30"
                strokeWidth={0.5}
                style={{ default: { outline: "none" }, hover: { outline: "none" }, pressed: { outline: "none" } }}
              />
            ))
          }
        </Geographies>

        {picked &&
          dests.map((d) => <Line key={d.code} from={bom.c} to={d.c} stroke="#4dcea5" strokeWidth={1} strokeOpacity={0.7} />)}
        {picked &&
          dests.map((d) => (
            <Marker key={d.code} coordinates={d.c}>
              <circle r={2} fill="#4dcea5" />
              <text x={5} y={3} fill="#a7c7b9" fontSize={8} letterSpacing={1}>{d.code}</text>
            </Marker>
          ))}

        <Marker coordinates={bom.c}>
          <circle r={4} fill={picked ? "#fff" : "#030706"} stroke="#e5efeb" strokeWidth={1.5} />
          <text x={9} y={4} fill="#e5efeb" fontSize={11} fontWeight={700} letterSpacing={1}>BOM</text>
        </Marker>
      </ComposableMap>
    </div>
  );
});

function Step({ label, opts, i, set }: { label: string; opts: string[]; i: number; set: (i: number) => void }) {
  return (
    <div className="border border-[#1c3b2d] bg-[#0a1511] px-4 py-3">
      <div className="flex justify-between text-[11px] font-bold tracking-[0.2em]">
        <span className="text-[#c4d4cc]">{label}</span>
        <span className="text-[#e5efeb]">{opts[i]}</span>
      </div>
      <input type="range" min={0} max={opts.length - 1} step={1} value={i} onChange={(e) => set(+e.target.value)} className="mt-3 h-1 w-full cursor-pointer accent-[#4dcea5]" />
    </div>
  );
}

function Accordion({ title, children }: { title: string; children: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={panel}>
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-3 py-2.5 text-[10px] font-bold tracking-[0.2em] text-[#9bafa6]">
        {title}
        <ChevronDown size={14} className={open ? "rotate-180" : ""} />
      </button>
      {open && <p className="px-3 pb-3 text-xs text-[#6d9582]">{children}</p>}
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

  return (
    <div className="relative h-screen overflow-hidden bg-[#030706]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_60%_50%,rgba(21,75,53,0.28),transparent_60%)]" />
      <Globe picked={!!pick} />

      {/* top bar */}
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

      {/* airport list */}
      <section className={`absolute left-2.5 top-10 z-10 w-[400px] p-2 ${panel}`}>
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

      {/* settings + start */}
      <section className={`absolute bottom-2.5 left-2.5 z-10 w-[400px] space-y-3 p-3 ${panel}`}>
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

      {/* airport info */}
      {airport && (
        <aside className="absolute right-2.5 top-10 z-10 w-[min(560px,32vw)] min-w-[320px] space-y-2.5">
          <div className={`p-3 ${panel}`}>
            <div className="mb-3 flex items-start justify-between">
              <h3 className="text-xs font-bold tracking-[0.1em] text-[#e5efeb]">
                <span className="mr-1 text-mint">{airport.code}/{airport.icao}</span> {BOM_INFO.name}
              </h3>
              <div className="ml-3 flex h-[26px] w-10 shrink-0 flex-col overflow-hidden border border-[#1c3b2d]">
                <i className="flex-1 bg-[#ff9933]" /><i className="flex-1 bg-white" /><i className="flex-1 bg-[#138808]" />
              </div>
            </div>
            <div className="flex gap-4">
              <svg viewBox="0 0 300 240" className="h-56 flex-1 border border-[#1c3b2d] bg-[#0a1511]">
                <g stroke="#e5efeb" strokeWidth="4">
                  <line x1="30" y1="120" x2="270" y2="120" />
                  <line x1="105" y1="40" x2="215" y2="200" />
                </g>
                <g fill="#a7c7b9" fontSize="10" textAnchor="middle">
                  <text x="18" y="124">09</text><text x="282" y="124">27</text>
                  <text x="100" y="34">14</text><text x="222" y="214">32</text>
                </g>
                <text x="12" y="232" fill="#557467" fontSize="8" letterSpacing="2">SCHEMATIC</text>
              </svg>
              <div className="flex w-40 flex-col justify-between text-right">
                <div className="grid grid-cols-2 gap-y-3 text-left">
                  {BOM_INFO.stats.map(([k, v]) => (
                    <div key={k}>
                      <div className="text-sm font-bold text-[#e5efeb]">{v}</div>
                      <div className="text-[9px] tracking-[0.2em] text-[#6d9582]">{k}</div>
                    </div>
                  ))}
                </div>
                <div className="space-y-1 text-[10px] text-mint">
                  {BOM_INFO.runways.map(([r, d]) => (
                    <div key={r} className="flex justify-between"><span>{r}</span><span className="text-[#9bafa6]">{d}</span></div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <Accordion title="TRAFFIC">{`${TRAFFIC[traffic]} traffic. Mixed domestic and international movements.`}</Accordion>
          <Accordion title="WEATHER">{`${WEATHER[weather]}. Random picks conditions at session start.`}</Accordion>
        </aside>
      )}
    </div>
  );
}