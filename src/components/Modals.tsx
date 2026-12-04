import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { AIRPORTS, type Airport } from "../data/airports";
import { BRAND } from "../brand";
import { useSettings, type Settings } from "../settings";
import type { ModalKey, Session } from "../types";

/* ---------- primitives ---------- */
function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm fade-in" onClick={onClose}>
      <div
        role="dialog"
        aria-modal
        className={`relative max-h-[88vh] w-full overflow-y-auto border pop-in border-[#315744] bg-[#0b1712] p-8 shadow-[0_0_80px_rgba(77,206,165,0.08)] ${wide ? "max-w-3xl" : "max-w-md"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="absolute right-4 top-4 text-[#9bafa6] hover:text-white" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
        <h2 className="mb-6 text-lg tracking-[0.2em] text-[#50d3a8]">{title}</h2>
        {children}
      </div>
    </div>
  );
}

const chip = (on: boolean) =>
  `border px-3 py-2 text-xs font-bold tracking-[0.15em] transition ${on ? "border-mint bg-mint text-[#03110c]" : "border-[#1c3b2d] bg-[#10251c] text-[#9bafa6] hover:border-[#50d3a8]"}`;

function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={String(o.v)} className={chip(o.v === value)} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="mb-5">
    <div className="mb-2 text-[10px] tracking-[0.2em] text-[#6d9582]">{label}</div>
    {children}
  </div>
);

const primary = "bg-mint px-6 py-3 text-sm font-bold tracking-[0.25em] text-[#03110c] transition hover:bg-[#72e5bf]";
const ghost = "px-4 py-3 text-xs font-bold tracking-[0.2em] text-[#9bafa6] hover:text-[#50d3a8]";

/* ---------- airport select + setup ---------- */
const LIST = ["BOM", "DEL", "BLR", "HYD", "MAA", "CCU", "AMD", "GOI"];

function AirportModal({ onClose, onStart }: { onClose: () => void; onStart: (s: Session) => void }) {
  const [pick, setPick] = useState<Airport | null>(null);
  const [duration, setDuration] = useState(60);
  const [weather, setWeather] = useState("RANDOM");
  const [traffic, setTraffic] = useState("NORMAL");

  if (!pick)
    return (
      <Modal title="SELECT AIRPORT" onClose={onClose}>
        <div className="flex flex-col gap-2.5">
          {LIST.map((code) => AIRPORTS.find((a) => a.code === code)!).map((a) => (
            <button
              key={a.code}
              disabled={!a.live}
              onClick={() => setPick(a)}
              className="flex items-center justify-between border border-[#1c3b2d] bg-[#10251c] p-3 text-left text-[#c4d4cc] enabled:hover:border-[#50d3a8] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span>
                <b className="tracking-widest">{a.code}</b> <span className="text-[#6d9582]">{a.icao}</span> — {a.city}
              </span>
              <span className="text-[10px] tracking-[0.15em] text-mint">{a.live ? "LIVE" : "SOON"}</span>
            </button>
          ))}
        </div>
      </Modal>
    );

  return (
    <Modal title={`${pick.code} — ${pick.city.toUpperCase()}`} onClose={onClose}>
      <Field label="DURATION">
        <Seg value={duration} onChange={setDuration} options={[{ v: 30, label: "30 MIN" }, { v: 60, label: "60 MIN" }, { v: 120, label: "120 MIN" }, { v: 0, label: "FREE" }]} />
      </Field>
      <Field label="WEATHER">
        <Seg value={weather} onChange={setWeather} options={["RANDOM", "CLEAR", "RAIN", "MONSOON", "FOG"].map((v) => ({ v, label: v }))} />
      </Field>
      <Field label="TRAFFIC">
        <Seg value={traffic} onChange={setTraffic} options={["LIGHT", "NORMAL", "BUSY"].map((v) => ({ v, label: v }))} />
      </Field>
      <div className="mt-8 flex items-center justify-between">
        <button className={ghost} onClick={() => setPick(null)}>BACK</button>
        <button className={primary} onClick={() => onStart({ airport: pick, duration, weather, traffic })}>START</button>
      </div>
    </Modal>
  );
}

/* ---------- how to play ---------- */
export type Tab = "basics" | "commands" | "controls" | "scoring";

const COMMANDS: [string, string][] = [
  ["PSHBK N", "Push back and stop facing that compass point. Includes start-up approval."],
  ["START", "Approve start-up for aircraft that leave the stand under their own power."],
  ["STBY", "Stand by. Answers a call without clearing anything."],
  ["27", "Taxi to the hold of runway 27 for departure."],
  ["GATE 14 / STAND 63", "Taxi to that parking position."],
  ["K E N", "PATH: taxiways in the order they are taxied."],
  ["-K / --K", "Hold short of taxiway K / hold at its first intersection."],
  ["CROSS 14", "Cross runway 14."],
  ["BKTRK 09", "Cross and then travel the runway centreline."],
  ["27 LINE UP", "Enter the runway and wait."],
  ["27 LINE UP BHND", "Line up once the traffic ahead has moved off."],
  ["27 CLRD TAKEOFF", "Cleared for takeoff."],
  ["27 CLRD LAND", "Cleared to land."],
  ["VCTE K", "Vacate the runway via exit K."],
  ["EXPD", "Expedite a takeoff or vacate."],
  ["HOLD / RESUME", "Stop where they stand / continue the cleared route."],
  ["ABORT", "Reject a takeoff that is already rolling."],
  ["GO AROUND", "Discontinue the approach."],
  ["CONTINUE", "Answer the first call on final: continue approach."],
  ["CNCL LAND", "Take back a landing clearance."],
  ["MIN SPEED", "Minimum approach speed (RESUME SPEED cancels)."],
];

const CONTROLS: [string, string][] = [
  ["SPACE", "Pause / resume"],
  ["T", "Show or hide taxiway labels"],
  ["F", "Fullscreen"],
  ["↑ / ↓", "Select previous / next aircraft"],
  ["/", "Focus the command bar"],
  ["ENTER", "Send instruction"],
  ["ESC", "Close window"],
  ["RIGHT CLICK", "Toggle 20 NM radar (tower inbound)"],
];

function HowToModal({ onClose, initial }: { onClose: () => void; initial: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);
  const tabs: Tab[] = ["basics", "commands", "controls", "scoring"];

  return (
    <Modal title="HOW TO PLAY" onClose={onClose} wide>
      <div className="mb-6 flex gap-2">
        {tabs.map((t) => (
          <button key={t} className={chip(t === tab)} onClick={() => setTab(t)}>{t.toUpperCase()}</button>
        ))}
      </div>

      <div className="space-y-4 text-sm leading-relaxed text-[#9bafa6]">
        {tab === "basics" && (
          <>
            <p>Every instruction has three slots: <b className="text-[#e5efeb]">CALLSIGN</b>, <b className="text-[#e5efeb]">TARGET</b> and <b className="text-[#e5efeb]">PATH</b>. Click an aircraft or its strip and the callsign fills in.</p>
            <pre className="border border-[#1c3b2d] bg-[#07100d] p-3 text-[#a7f3d9]">{"IGO5112 27 K E N        taxi to hold of 27 via K, E, N\nAIC131 PSHBK SE           push back facing south-east\nAKJ1103 27 CLRD TAKEOFF   cleared for takeoff"}</pre>
            <p><b className="text-[#e5efeb]">Departures:</b> pushback → taxi to the runway hold → takeoff clearance.</p>
            <p><b className="text-[#e5efeb]">Arrivals:</b> landing clearance on final → vacate the runway → taxi to the gate.</p>
            <p>Mumbai has two crossing runways (09/27 and 14/32). Keep the junction clear.</p>
          </>
        )}
        {tab === "commands" && (
          <div className="grid grid-cols-[190px_1fr] gap-x-4 gap-y-2">
            {COMMANDS.map(([c, d]) => (
              <div key={c} className="contents">
                <code className="text-[#a7f3d9]">{c}</code>
                <span>{d}</span>
              </div>
            ))}
          </div>
        )}
        {tab === "controls" && (
          <div className="grid grid-cols-[120px_1fr] gap-x-4 gap-y-2">
            {CONTROLS.map(([k, d]) => (
              <div key={k} className="contents">
                <kbd className="w-fit border border-[#315744] px-2 text-[#a7f3d9]">{k}</kbd>
                <span>{d}</span>
              </div>
            ))}
          </div>
        )}
        {tab === "scoring" && (
          <>
            <p>Each flight is scored when you are done with it: on-time pushback, short taxi, on-time departure or parking.</p>
            <p>Safety dominates. Occupied-runway events, close air traffic and hard braking on the ground drop the score immediately and cap how high it can recover.</p>
            <p>Clearances issued early and correctly earn a small bonus. Early and wrong costs more than being careful.</p>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ---------- settings ---------- */
function Slider({ label, k }: { label: string; k: "ui" | "radio" | "aircraft" }) {
  const { s, set } = useSettings();
  return (
    <label className="mb-4 flex items-center gap-4 text-xs tracking-[0.15em] text-[#9bafa6]">
      <span className="w-36">{label}</span>
      <input type="range" min={0} max={100} value={s[k]} onChange={(e) => set({ [k]: +e.target.value } as Partial<Settings>)} className="flex-1 accent-[#4dcea5]" />
      <span className="w-10 text-right">{s[k]}%</span>
    </label>
  );
}

function SettingsModal({ onClose }: { onClose: () => void }) {
  const { s, set } = useSettings();
  return (
    <Modal title="SETTINGS" onClose={onClose}>
      <Field label="TEXT SIZE">
        <Seg value={s.text} onChange={(text) => set({ text })} options={[{ v: "small", label: "SMALL" }, { v: "normal", label: "NORMAL" }, { v: "big", label: "BIG" }]} />
      </Field>
      <Field label="DISPLAY STYLE">
        <Seg value={s.display} onChange={(display) => set({ display })} options={[{ v: "default", label: "DEFAULT" }, { v: "crt", label: "CRT-SCREEN" }]} />
      </Field>
      <Field label="SOUNDS">
        <Slider label="UI" k="ui" />
        <Slider label="RADIO STATIC" k="radio" />
        <Slider label="AIRCRAFT SOUNDS" k="aircraft" />
        <Seg value={s.mute ? 1 : 0} onChange={(v) => set({ mute: v === 1 })} options={[{ v: 0, label: "MUTE OFF" }, { v: 1, label: "MUTE ON" }]} />
      </Field>
    </Modal>
  );
}

/* ---------- static info ---------- */
const Text = ({ children }: { children: ReactNode }) => <p className="text-sm leading-relaxed text-[#9bafa6]">{children}</p>;

function BugModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="REPORT BUG" onClose={onClose}>
      <textarea rows={5} placeholder="What went wrong?" className="w-full border border-[#1c3b2d] bg-[#07100d] p-3 text-sm text-[#c4d4cc] outline-none focus:border-[#50d3a8]" />
      <p className="mt-3 text-[11px] leading-relaxed text-[#65766e]">The last few minutes of the session are attached. No account or IP is stored. The simulation is paused while this window is open.</p>
      <div className="mt-6 flex justify-between">
        <button className={ghost} onClick={onClose}>CANCEL</button>
        <button className={primary} onClick={onClose}>SEND REPORT</button>
      </div>
    </Modal>
  );
}

/* ---------- host ---------- */
export function ModalHost({ modal, onClose, onStart, howTab = "basics" }: { modal: ModalKey; onClose: () => void; onStart?: (s: Session) => void; howTab?: Tab }) {
  switch (modal) {
    case "airport": return <AirportModal onClose={onClose} onStart={onStart!} />;
    case "how": return <HowToModal onClose={onClose} initial={howTab} />;
    case "settings": return <SettingsModal onClose={onClose} />;
    case "bug": return <BugModal onClose={onClose} />;
    case "about":
      return (
        <Modal title="ABOUT" onClose={onClose}>
          <Text>{BRAND.a} {BRAND.b} is a browser-based air traffic control simulator for Indian airports. You run tower and ground at Mumbai (BOM); more airports are coming.</Text>
          <p className="mt-4 text-[11px] text-[#65766e]">For entertainment only. Not for real-world navigation or training.</p>
        </Modal>
      );
    case "contact":
      return (
        <Modal title="CONTACT" onClose={onClose}>
          <Text>Suggestions and questions: <a className="text-mint hover:underline" href={`mailto:${BRAND.email}`}>{BRAND.email}</a></Text>
        </Modal>
      );
    case "support":
      return (
        <Modal title={`SUPPORT ${BRAND.a}`} onClose={onClose}>
          <Text>{BRAND.a} is free to play. Support keeps the servers running and funds new airports.</Text>
          <a href="#" className={`mt-6 inline-block ${primary}`}>SUPPORT US</a>
        </Modal>
      );
  }
}