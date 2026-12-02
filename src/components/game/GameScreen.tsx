import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BRAND } from "../../brand";
import { FLIGHTS } from "../../data/mock";
import { placeMock } from "../../data/airfield";
import { ModalHost, type Tab } from "../Modals";
import type { ModalKey, Session } from "../../types";
import AirfieldView from "./AirfieldView";
import CommandBar from "./CommandBar";
import { Radio, Schedule, Strips, Weather, type LogLine } from "./Panels";

const utc = () => new Date().toISOString().slice(11, 19);

function Clock() {
  const [t, setT] = useState(utc);
  useEffect(() => {
    const id = setInterval(() => setT(utc()), 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="text-xs tracking-[0.15em] text-[#9bafa6]">{t}Z</span>;
}

const Btn = ({ children, onClick, active }: { children: ReactNode; onClick: () => void; active?: boolean }) => (
  <button onClick={onClick} className={`px-3 py-1.5 text-[0.625rem] font-bold tracking-[0.2em] transition ${active ? "bg-mint text-[#03110c]" : "text-[#9bafa6] hover:text-[#50d3a8]"}`}>
    {children}
  </button>
);

export default function GameScreen({ session, onExit, onRestart }: { session: Session; onExit: () => void; onRestart: () => void }) {
  const flights = useMemo(() => placeMock(FLIGHTS), []);
  const [selected, setSelected] = useState("");
  const [paused, setPaused] = useState(false);
  const [taxiways, setTaxiways] = useState(true);
  const [modal, setModal] = useState<ModalKey | null>(null);
  const [howTab, setHowTab] = useState<Tab>("basics");
  const [log, setLog] = useState<LogLine[]>([
    { t: utc(), who: "SYS", text: `${session.airport.icao} tower online. Runway 27 in use.${session.sandbox ? " Sandbox mode." : ""}` },
  ]);
  const [score] = useState<number | null>(null); // wire to the sim
  const inputRef = useRef<HTMLInputElement>(null);

  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());

  const send = (callsign: string, text: string) => {
    setLog((l) => [...l, { t: utc(), who: "TWR", text: `${callsign} ${text}` }]);
    setTimeout(() => setLog((l) => [...l, { t: utc(), who: "PLT", text: `${text}, ${callsign}` }]), 700);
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
        setSelected(flights[(i + d + flights.length) % flights.length].callsign);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal, selected, flights]);

  const open = (m: ModalKey, tab: Tab = "basics") => { setHowTab(tab); setModal(m); };

  return (
    <div className="relative flex h-screen w-full flex-col bg-[#030706] text-[#e5efeb]">
      <header className="z-10 flex items-center justify-between border-b border-[#1c3b2d] bg-[#060d0a] px-4 py-2">
        <div className="flex items-center gap-5">
          <span className="text-sm font-bold tracking-[0.1em]">{BRAND.a} <span className="font-normal text-[#9bafa6]">{BRAND.b}</span></span>
          <span className="text-xs tracking-[0.2em] text-mint">{session.airport.icao}</span>
          <Clock />
          <span className="text-[0.625rem] tracking-[0.25em] text-[#6d9582]">
            SCORE <b className="ml-1 text-sm text-[#e5efeb]">{score === null ? "—.—" : score.toFixed(1)}</b>
          </span>
        </div>
        <div className="flex items-center">
          <Btn onClick={() => open("bug")}>REPORT BUG</Btn>
          <Btn onClick={() => setTaxiways((v) => !v)} active={taxiways}>TAXIWAYS</Btn>
          <Btn onClick={fullscreen}>FULL</Btn>
          <Btn onClick={() => open("how", "controls")}>CONTROLS</Btn>
          <Btn onClick={() => open("settings")}>SET</Btn>
          <Btn onClick={() => setPaused(true)} active={paused}>PAUSE</Btn>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        <aside className="z-10 flex w-72 flex-col gap-3 p-3 max-lg:hidden">
          <Strips flights={flights} selected={selected} onSelect={setSelected} />
          <Weather weather={session.weather} />
        </aside>

        <div className="relative flex-1 overflow-hidden">
          <AirfieldView flights={flights} selected={selected} onSelect={setSelected} taxiways={taxiways} />
        </div>

        <aside className="z-10 flex w-80 flex-col gap-3 p-3 max-lg:hidden">
          <Schedule flights={flights} />
          <Radio log={log} />
        </aside>
      </div>

      <CommandBar flights={flights} selected={selected} onSelect={setSelected} onSend={send} inputRef={inputRef} />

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