import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Bug, Keyboard, Layers, Maximize, Pause, Settings, Volume2, VolumeX } from "lucide-react";
import { BRAND } from "../../brand";
import { useSettings } from "../../settings";
import { ModalHost, type Tab } from "../Modals";
import type { ModalKey, Session } from "../../types";
import AirfieldView from "./AirfieldView";
import { AtisPanel, Radio, Schedule, StatusStrip, type LogLine } from "./Panels";
import { activeRwy, wxFor } from "../../data/weather";
import RadarView from "./RadarView";
import WeatherView from "./WeatherView";
import { Sim } from "../../sim/engine";

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const utc = () => new Date().toISOString().slice(11, 19);
const VIEWS = ["AIRPORT VIEW", "RADAR VIEW", "WEATHER VIEW"];

const Hb = ({ children, onClick, active }: { children: ReactNode; onClick: () => void; active?: boolean }) => (
  <button onClick={onClick}
    className={`px-2.5 py-1 text-[10px] font-bold tracking-[0.18em] transition ${active ? "bg-[#10251c] text-mint" : "text-[#9bafa6] hover:text-mint"}`}>
    {children}
  </button>
);

const Ib = ({ icon, label, onClick, active }: { icon: ReactNode; label: string; onClick: () => void; active?: boolean }) => (
  <button title={label} aria-label={label} onClick={onClick}
    className={`grid h-6 w-7 place-items-center transition ${active ? "text-mint" : "text-[#9bafa6] hover:text-mint"}`}>
    {icon}
  </button>
);

export default function GameScreen({ session, onExit, onRestart }: { session: Session; onExit: () => void; onRestart: () => void }) {
  const { s, set } = useSettings();
  const wx = useMemo(() => wxFor(session.weather), [session]); // eslint-disable-line react-hooks/exhaustive-deps  // CHANGED (was [session.weather])
  const rwy = activeRwy(wx);
  const sim = useMemo(() => new Sim({ rwy, traffic: session.traffic, wx, duration: session.duration }), [session]); // eslint-disable-line react-hooks/exhaustive-deps
  const snap = useSyncExternalStore(sim.subscribe, sim.getSnapshot);
  const flights = snap.ac;
  const score = snap.score;
  const left = session.duration ? Math.max(0, session.duration * 60 - snap.t) : null; // null = free play
  const active = useMemo(() => ({ [rwy]: "ACTV MIX" }), [rwy]);
  const occupied = false; // runway state intentionally not shown
  const [selected, setSelected] = useState("");
  const [paused, setPaused] = useState(false);
  const [taxiways, setTaxiways] = useState(true);
  const [view, setView] = useState(0);
  const [modal, setModal] = useState<ModalKey | null>(null);
  const [howTab, setHowTab] = useState<Tab>("basics");
  const [cmd, setCmd] = useState("");
  const [log, setLog] = useState<LogLine[]>([]);
  const [now, setNow] = useState(() => new Date());
  const [freq, setFreq] = useState("TWR");
  const [hint, setHint] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    const h = setTimeout(() => setHint(false), 8000);
    return () => { clearInterval(id); clearTimeout(h); };
  }, []);

  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
  const push = (who: LogLine["who"], text: string) => setLog((l) => [...l, { t: utc(), who, text }]);
  const select = (cs: string, focus = false) => {
    setSelected(cs); setCmd(cs + " ");
    if (focus) inputRef.current?.focus();
  };

  // ---- simulation wiring: radio log, pause, game clock ----
  const pushRef = useRef(push);
  pushRef.current = push;
  useEffect(() => { sim.onRadio = (who, text) => pushRef.current(who, text); }, [sim]);
  useEffect(() => { sim.paused = paused || !!modal; }, [sim, paused, modal]);
  useEffect(() => {
    let last = performance.now(), id = 0;
    const loop = (n: number) => { sim.step((n - last) / 1000); last = n; id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [sim]);

  const submit = () => {
    const raw = cmd.trim().toUpperCase();
    if (!raw) return;
    push("TWR", raw); setCmd("");
    const cs = raw.split(/\s+/)[0];
    if (flights.some((x) => x.callsign === cs)) setSelected(cs);
    sim.command(raw);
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
        if (!flights.length) return;
        const i = flights.findIndex((f) => f.callsign === selected);
        const d = e.key === "ArrowDown" ? 1 : -1;
        select(flights[(i + d + flights.length) % flights.length].callsign);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, selected, flights]);

  const open = (m: ModalKey, tab: Tab = "basics") => { setHowTab(tab); setModal(m); };

  // right-click: toggle the 20 NM radar (tower inbound) and back
  const onContext = (e: React.MouseEvent) => {
    e.preventDefault();
    if (modal || paused) return;
    setHint(false);
    setView((v) => (v === 1 ? 0 : 1));
  };

  const layer = (i: number) =>
    `absolute inset-x-0 bottom-0 top-8 transition-[opacity,scale,visibility] duration-300 ease-out ${view === i ? "" : "pointer-events-none invisible scale-[0.985] opacity-0"}`;
  const rowHide = (hide: boolean, dir: "up" | "down") =>
    `transition-[opacity,translate,visibility] duration-300 ease-out ${hide ? `invisible opacity-0 ${dir === "up" ? "-translate-y-3" : "translate-y-3"}` : ""}`;

  return (
    <div onContextMenu={onContext} className="relative h-screen w-full overflow-hidden bg-[#030706] text-[#e5efeb]">
      {/* top bar */}
      <header className="absolute inset-x-0 top-0 z-30 flex h-8 items-center border-b border-[#10251c] bg-[#050a08] px-3 text-[10px] tracking-[0.18em]">
        <span className="border border-[#f1f4f2] px-1.5 text-[11px] font-bold text-[#f1f4f2]">{BRAND.a} {BRAND.b}</span>
        <nav className="ml-5 flex gap-1">
          {VIEWS.map((v, i) => <Hb key={v} onClick={() => setView(i)} active={view === i}>{v}</Hb>)}
        </nav>
        <div className="absolute left-1/2 -translate-x-1/2 text-[#9bafa6] max-2xl:hidden">TWRSCORE <span className="ml-1 text-[#e5efeb]">{score.toFixed(1)}</span></div>
        <div className="ml-auto flex items-center gap-0.5">
          <span className="mr-3 text-[#9bafa6]">{left === null ? "FREE PLAY" : <>TIME <b className="ml-1 text-[#e5efeb]">{mmss(left)}</b></>}</span>
          <Ib icon={<Bug size={14} />} label="Report bug" onClick={() => open("bug")} />
          <Ib icon={<Layers size={14} />} label={taxiways ? "Hide taxiways" : "Show taxiways"} onClick={() => setTaxiways((v) => !v)} active={taxiways} />
          <Ib icon={<Maximize size={14} />} label="Fullscreen" onClick={fullscreen} />
          <Ib icon={<Keyboard size={14} />} label="Controls" onClick={() => open("how", "controls")} />
          <Ib icon={<Settings size={14} />} label="Settings" onClick={() => open("settings")} />
          <Ib icon={<Pause size={14} />} label="Pause" onClick={() => setPaused(true)} />
          <Ib icon={s.mute ? <VolumeX size={14} /> : <Volume2 size={14} />} label="Toggle sound" onClick={() => set({ mute: !s.mute })} />
        </div>
      </header>
      <StatusStrip now={now} wx={wx} rwy={rwy} occupied={occupied} freq={freq} onFreq={setFreq} />

      {/* views */}
      <div className={layer(0)}>
        <div className="absolute inset-0 top-7">
          <AirfieldView flights={flights} selected={selected} onSelect={(c) => select(c, true)} taxiways={taxiways} active={active} occupied={occupied} />
        </div>
      </div>
      <div className={layer(1)}>
        <RadarView flights={flights} selected={selected} onSelect={(c) => select(c, true)} />
      </div>
      <div className={layer(2)}>
        <WeatherView wx={wx} now={now} />
      </div>

      {view !== 2 && <div className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(0,0,0,0.5)_100%)]" />}

      {/* floating panels */}
      <div
        className={`pop-in pointer-events-none absolute inset-x-3 top-[72px] z-10 flex items-start justify-between gap-3 max-lg:hidden ${rowHide(view === 2, "up")}`}
        style={{ animationDelay: "150ms" }}
      >
        <Schedule dep={snap.board.dep} arr={snap.board.arr} />
      </div>
      <div
        className={`pop-in pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-end justify-between gap-3 max-lg:hidden ${rowHide(view === 2, "down")}`}
        style={{ animationDelay: "250ms" }}
      >
        <Radio log={log} flights={flights} value={cmd} onChange={setCmd} onSubmit={submit} inputRef={inputRef} freq={`${freq} ${freq === "TWR" ? "118.1" : freq === "GND" ? "121.9" : freq === "DEL" ? "121.85" : "126.4"}`} />
        <AtisPanel now={now} wx={wx} />
      </div>

      {hint && view === 0 && (
        <div className="fade-in pointer-events-none absolute bottom-16 left-1/2 z-20 -translate-x-1/2 border border-[#1c3b2d] bg-[#050b09]/85 px-4 py-2 text-[10px] tracking-[0.2em] text-[#9bafa6] backdrop-blur">
          <b className="text-mint">RIGHT-CLICK</b> · 20 NM RADAR
        </div>
      )}

      {paused && !modal && !snap.done && (
        <div className="fade-in fixed inset-0 z-40 grid place-items-center bg-black/70 backdrop-blur-sm">
          <div className="pop-in flex flex-col items-center gap-4">
            <h2 className="mb-2 text-sm tracking-[0.4em] text-[#6d9582]">PAUSED</h2>
            <button onClick={() => setPaused(false)} className="w-56 bg-mint py-3 text-sm font-bold tracking-[0.3em] text-[#03110c] hover:bg-[#72e5bf]">CONTINUE</button>
            <button onClick={onRestart} className="w-56 border border-[#315744] py-3 text-xs font-bold tracking-[0.3em] text-[#9bafa6] hover:text-mint">RESTART</button>
            <button onClick={onExit} className="w-56 border border-[#315744] py-3 text-xs font-bold tracking-[0.3em] text-[#9bafa6] hover:text-mint">HOME</button>
          </div>
        </div>
      )}

      {snap.done && (
        <div className="fade-in fixed inset-0 z-40 grid place-items-center bg-black/80 backdrop-blur-sm">
          <div className="pop-in flex w-72 flex-col items-center gap-4">
            <h2 className="text-sm tracking-[0.4em] text-[#6d9582]">SESSION COMPLETE</h2>
            <div className="mb-2 text-center">
              <div className="text-5xl font-medium text-mint">{score.toFixed(1)}</div>
              <div className="mt-1 text-[10px] tracking-[0.25em] text-[#9bafa6]">TWRSCORE</div>
            </div>
            <div className="mb-2 grid w-full grid-cols-3 border border-[#1c3b2d] bg-[#0a1511] py-3 text-center text-[10px] tracking-[0.2em] text-[#9bafa6]">
              <div><b className="block text-lg text-[#e5efeb]">{snap.stats.dep}</b>DEPARTED</div>
              <div><b className="block text-lg text-[#e5efeb]">{snap.stats.arr}</b>LANDED</div>
              <div><b className="block text-lg text-[#e5efeb]">{snap.stats.ga}</b>GO-AROUNDS</div>
            </div>
            <button onClick={onRestart} className="w-full bg-mint py-3 text-sm font-bold tracking-[0.3em] text-[#03110c] hover:bg-[#72e5bf]">RESTART</button>
            <button onClick={onExit} className="w-full border border-[#315744] py-3 text-xs font-bold tracking-[0.3em] text-[#9bafa6] hover:text-mint">HOME</button>
          </div>
        </div>
      )}

      {modal && <ModalHost modal={modal} howTab={howTab} onClose={() => setModal(null)} />}
    </div>
  );
}