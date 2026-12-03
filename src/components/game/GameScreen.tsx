import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { BRAND } from "../../brand";
import { ARRIVALS, DEPARTURES, FLIGHTS } from "../../data/mock";
import { placeMock } from "../../data/airfield";
import { useSettings } from "../../settings";
import { ModalHost, type Tab } from "../Modals";
import type { ModalKey, Session } from "../../types";
import AirfieldView from "./AirfieldView";
import { AtisPanel, Radio, RadarMini, Schedule, Strips, type LogLine } from "./Panels";
import { activeRwy, wxFor } from "../../data/weather";
import { EXTRA_TARGETS } from "../../data/radar";
import RadarView from "./RadarView";
import WeatherView from "./WeatherView";


const utc = () => new Date().toISOString().slice(11, 19);
const VIEWS = ["AIRPORT VIEW", "RADAR VIEW", "WEATHER VIEW"];

const Hb = ({ children, onClick, active, solid }: { children: ReactNode; onClick: () => void; active?: boolean; solid?: boolean }) => (
  <button onClick={onClick}
    className={`px-2.5 py-1 text-[10px] font-bold tracking-[0.18em] transition ${solid ? "bg-mint text-[#03110c] hover:bg-[#72e5bf]" : active ? "bg-[#10251c] text-mint" : "text-[#9bafa6] hover:text-mint"}`}>
    {children}
  </button>
);

export default function GameScreen({ session, onExit, onRestart }: { session: Session; onExit: () => void; onRestart: () => void }) {
  const { s, set } = useSettings();
  const flights = useMemo(() => placeMock(FLIGHTS), []);
  const wx = useMemo(() => wxFor(session.weather), [session.weather]);
  const active = useMemo(() => ({ [activeRwy(wx)]: "ACTV MIX" }), [wx]);
  const [selected, setSelected] = useState("");
  const [paused, setPaused] = useState(false);
  const [taxiways, setTaxiways] = useState(true);
  const [view, setView] = useState(0);
  const [modal, setModal] = useState<ModalKey | null>(null);
  const [howTab, setHowTab] = useState<Tab>("basics");
  const [cmd, setCmd] = useState("");
  const [log, setLog] = useState<LogLine[]>([]);
  const [now, setNow] = useState(() => new Date());
  const [score] = useState<number | null>(null); // wire to the sim
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  const push = (who: LogLine["who"], text: string) => setLog((l) => [...l, { t: utc(), who, text }]);
  const select = (cs: string, focus = false) => {
    setSelected(cs); setCmd(cs + " ");
    if (focus) inputRef.current?.focus();
  };

  const submit = () => {
    const raw = cmd.trim().toUpperCase();
    if (!raw) return;
    const [cs, ...rest] = raw.split(/\s+/);
    const known = flights.some((x) => x.callsign === cs) || EXTRA_TARGETS.some((x) => x.callsign === cs);
    push("TWR", raw); setCmd("");
    if (!known) return void setTimeout(() => push("SYS", `UNKNOWN CALLSIGN ${cs}`), 200);
    setSelected(cs);
    if (!rest.length) return void setTimeout(() => push("SYS", `${cs}: NO INSTRUCTION`), 200);
    setTimeout(() => push("PLT", `${rest.join(" ")}, ${cs}`), 700);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modal || (e.target as HTMLElement).matches("input,select,textarea,button")) return;
      if (e.code === "Space") { e.preventDefault(); setPaused((p) => !p); }
      else if (e.key === "t") setTaxiways((v) => !v);
      else if (e.key === "f") fullscreen();
      else if (e.key === "/") { e.preventDefault(); inputRef.current?.focus(); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const i = flights.findIndex((f) => f.callsign === selected);
        const d = e.key === "ArrowDown" ? 1 : -1;
        select(flights[(i + d + flights.length) % flights.length].callsign);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, selected, flights]);

  const open = (m: ModalKey, tab: Tab = "basics") => { setHowTab(tab); setModal(m); };

  return (
    <div className="relative h-screen w-full overflow-hidden bg-[#030706] text-[#e5efeb]">
      {/* top bar */}
      <header className="absolute inset-x-0 top-0 z-30 flex h-6 items-center border-b border-[#10251c] bg-[#050a08] px-2 text-[10px] tracking-[0.18em]">
        <span className="border border-[#f1f4f2] px-1.5 text-[11px] font-bold text-[#f1f4f2]">{BRAND.a} {BRAND.b}</span>
        <span className="ml-3 text-mint">Version 0.1.0 (IN DEVELOPMENT)</span>
        <nav className="ml-4 flex">
          {VIEWS.map((v, i) => <Hb key={v} onClick={() => setView(i)} active={view === i}>{v}</Hb>)}
        </nav>
        <div className="absolute left-1/2 -translate-x-1/2 text-[#9bafa6] max-2xl:hidden">TWRSCORE <span className="ml-1 text-[#e5efeb]">{score === null ? "–.–" : score.toFixed(1)}</span></div>
        <div className="ml-auto flex items-center">
          <Hb onClick={() => open("bug")} solid>REPORT BUG</Hb>
          <Hb onClick={() => setTaxiways((v) => !v)}>{taxiways ? "HIDE" : "SHOW"} TAXIWAYS</Hb>
          <Hb onClick={fullscreen}>FULLSCREEN</Hb>
          <Hb onClick={() => open("how", "controls")}>CONTROLS</Hb>
          <Hb onClick={() => open("settings")}>SETTINGS</Hb>
          <Hb onClick={() => setPaused(true)}>PAUSE</Hb>
          <button onClick={() => set({ mute: !s.mute })} aria-label="Toggle sound" className="ml-2 mr-1 text-[#9bafa6] hover:text-mint">
            {s.mute ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
        </div>
      </header>

      {/* map */}
      {view === 0 && (
        <div className="absolute inset-0 top-6">
          <AirfieldView flights={flights} selected={selected} onSelect={(c) => select(c, true)} taxiways={taxiways} active={active} />
        </div>
      )}
      {view === 1 && <RadarView flights={flights} selected={selected} onSelect={(c) => select(c, true)} />}
      {view === 2 && <WeatherView wx={wx} now={now} />}

      {/* floating panels */}
      <div className={`pointer-events-none absolute inset-x-3 top-[38px] z-10 flex items-start justify-between gap-3 max-lg:hidden ${view === 0 ? "" : "hidden"}`}>
        <Strips flights={flights} selected={selected} onSelect={(c) => select(c, true)} />
        <Schedule dep={DEPARTURES} arr={ARRIVALS} />
      </div>
      <div className={`pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-end justify-between gap-3 max-lg:hidden ${view === 2 ? "hidden" : ""}`}>
        <Radio log={log} flights={flights} value={cmd} onChange={setCmd} onSubmit={submit} inputRef={inputRef} />
        <div className="flex items-end gap-3">
          <RadarMini flights={flights} />
          <AtisPanel now={now} wx={wx} />
        </div>
      </div>

      {paused && !modal && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/70 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4">
            <h2 className="mb-2 text-sm tracking-[0.4em] text-[#6d9582]">PAUSED</h2>
            <button onClick={() => setPaused(false)} className="w-56 bg-mint py-3 text-sm font-bold tracking-[0.3em] text-[#03110c] hover:bg-[#72e5bf]">CONTINUE</button>
            <button onClick={onRestart} className="w-56 border border-[#315744] py-3 text-xs font-bold tracking-[0.3em] text-[#9bafa6] hover:text-mint">RESTART</button>
            <button onClick={onExit} className="w-56 border border-[#315744] py-3 text-xs font-bold tracking-[0.3em] text-[#9bafa6] hover:text-mint">HOME</button>
          </div>
        </div>
      )}

      {modal && <ModalHost modal={modal} howTab={howTab} onClose={() => setModal(null)} />}
    </div>
  );
}