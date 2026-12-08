import { useState, type ReactNode } from "react";
import { AIRPORTS, type Airport } from "../data/airports";
import { useSettings, type Settings } from "../settings";
import type { ModalKey, Session } from "../types";
import DocDialog, { Shell } from "./DocDialog";
import { DOCS } from "./legalDocs";

/* ---------- primitives ---------- */
function Modal({ title, meta, onClose, children, wide }: { title: string; meta?: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <Shell title={title} meta={meta} onClose={onClose} size={wide ? "lg" : "sm"} tall={wide}>
      {children}
    </Shell>
  );
}

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-mint";
const chip = (on: boolean) =>
  `border px-3.5 py-2 text-xs font-semibold transition-colors ${focus} ${
    on ? "border-mint bg-mint text-[#03110c]" : "border-[#1c3b2d] bg-[#0c1b15] text-[#9bb5a8] hover:border-[#2f8f6f] hover:text-white"
  }`;
const primary = `bg-mint px-7 py-3 text-xs font-bold tracking-[0.25em] text-[#03110c] transition-colors hover:bg-[#72e5bf] disabled:cursor-not-allowed disabled:opacity-40 ${focus}`;
const ghost = `px-3 py-3 text-xs font-semibold tracking-[0.15em] text-[#9bb5a8] transition-colors hover:text-mint ${focus}`;
const cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={String(o.v)} aria-pressed={o.v === value} className={chip(o.v === value)} onClick={() => onChange(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <div className="mb-6">
    <div className="mb-2.5 text-xs font-medium text-[#7fa391]">{label}</div>
    {children}
    {hint && <p className="mt-2.5 text-xs text-[#6d9582]">{hint}</p>}
  </div>
);
const B = ({ children }: { children: ReactNode }) => <b className="font-medium text-[#e5efeb]">{children}</b>;
const Code = ({ children }: { children: ReactNode }) => <code className="whitespace-nowrap text-[13px] text-[#a7f3d9]">{children}</code>;

/* ---------- airport select + setup ---------- */
const LIST = ["BOM", "DEL", "BLR", "HYD", "MAA", "CCU", "AMD", "GOI"];
const TRAFFIC_HINT: Record<string, string> = {
  LIGHT: "Fewer aircraft. A good way to learn the layout.",
  NORMAL: "A steady flow with room to think.",
  BUSY: "Constant demand. Expect conflicts at the runways.",
};

function AirportModal({ onClose, onStart }: { onClose: () => void; onStart: (s: Session) => void }) {
  const [pick, setPick] = useState<Airport | null>(null);
  const [duration, setDuration] = useState(60);
  const [weather, setWeather] = useState("RANDOM");
  const [traffic, setTraffic] = useState("NORMAL");

  if (!pick)
    return (
      <Modal title="Select airport" onClose={onClose}>
        <p className="mb-5 text-sm text-[#9bb5a8]">Choose where you'll take control. More airports are on the way.</p>
        <ul className="space-y-2">
          {LIST.map((code) => AIRPORTS.find((a) => a.code === code)!).map((a) => (
            <li key={a.code}>
              <button
                disabled={!a.live}
                onClick={() => setPick(a)}
                className={`flex w-full items-center gap-4 border border-[#1c3b2d] bg-[#0c1b15] px-4 py-3 text-left transition-colors enabled:hover:border-mint enabled:hover:bg-[#10251c] disabled:cursor-not-allowed disabled:opacity-45 ${focus}`}
              >
                <span className="w-14 text-xl font-bold tracking-wider text-white">{a.code}</span>
                <span className="flex-1">
                  <span className="block text-sm text-[#d6e6de]">{a.city}</span>
                  <span className="block text-xs text-[#6d9582]">{a.icao}</span>
                </span>
                {a.live ? (
                  <span className="flex items-center gap-1.5 text-xs font-medium text-mint">
                    <span className="h-1.5 w-1.5 rounded-full bg-mint shadow-[0_0_8px_#50d3a8]" />
                    Live
                  </span>
                ) : (
                  <span className="text-xs text-[#6d9582]">Coming soon</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    );

  return (
    <Modal title={`${pick.code} · ${pick.city}`} meta={`${pick.icao} · Set up your session`} onClose={onClose}>
      <Field label="Session length">
        <Seg value={duration} onChange={setDuration} options={[{ v: 30, label: "30 min" }, { v: 60, label: "1 hour" }, { v: 120, label: "2 hours" }, { v: 0, label: "Free play" }]} />
      </Field>
      <Field label="Weather">
        <Seg value={weather} onChange={setWeather} options={["RANDOM", "CLEAR", "RAIN", "MONSOON", "FOG"].map((v) => ({ v, label: cap(v) }))} />
      </Field>
      <Field label="Traffic" hint={TRAFFIC_HINT[traffic]}>
        <Seg value={traffic} onChange={setTraffic} options={["LIGHT", "NORMAL", "BUSY"].map((v) => ({ v, label: cap(v) }))} />
      </Field>
      <div className="mt-8 flex items-center justify-between border-t border-[#14302a] pt-5">
        <button className={ghost} onClick={() => setPick(null)}>BACK</button>
        <button className={primary} onClick={() => onStart({ airport: pick, duration, weather, traffic })}>START</button>
      </div>
    </Modal>
  );
}

/* ---------- how to play ---------- */
export type Tab = "basics" | "commands" | "controls" | "scoring";
const TABS: [Tab, string][] = [["basics", "Basics"], ["commands", "Commands"], ["controls", "Controls"], ["scoring", "Scoring"]];

const COMMANDS: { group: string; rows: [string, string][] }[] = [
  { group: "Pushback and start-up", rows: [
    ["PSHBK N", "Push back and stop facing that compass point. Includes start-up approval."],
    ["START", "Approve start-up for aircraft that leave the stand under their own power."],
    ["STBY", "Stand by. Answers a call without clearing anything."],
  ] },
  { group: "Taxi", rows: [
    ["27", "Taxi to the hold of runway 27 for departure."],
    ["GATE 14 / STAND 63", "Taxi to that parking position."],
    ["K E N", "Path: the taxiways to follow, in order."],
    ["-K / --K", "Hold short of taxiway K / hold at its first intersection."],
    ["CROSS 14", "Cross runway 14."],
    ["BKTRK 09", "Cross and then travel the runway centreline."],
  ] },
  { group: "Runway", rows: [
    ["27 LINE UP", "Enter the runway and wait."],
    ["27 LINE UP BHND", "Line up once the traffic ahead has moved off."],
    ["27 CLRD TAKEOFF", "Cleared for takeoff."],
    ["27 CLRD LAND", "Cleared to land."],
    ["VCTE K", "Vacate the runway via exit K."],
  ] },
  { group: "Control and corrections", rows: [
    ["EXPD", "Expedite a takeoff or vacate."],
    ["HOLD / RESUME", "Stop where they stand / continue the cleared route."],
    ["ABORT", "Reject a takeoff that is already rolling."],
    ["GO AROUND", "Discontinue the approach."],
    ["CONTINUE", "Answer the first call on final: continue approach."],
    ["CNCL LAND", "Take back a landing clearance."],
    ["MIN SPEED", "Minimum approach speed (RESUME SPEED cancels)."],
  ] },
];

const CONTROLS: [string, string][] = [
  ["Space", "Pause / resume"],
  ["T", "Show or hide taxiway labels"],
  ["F", "Fullscreen"],
  ["↑  ↓", "Select previous / next aircraft"],
  ["/", "Focus the command bar"],
  ["Enter", "Send instruction"],
  ["Esc", "Close window"],
  ["Right click", "Toggle 20 NM radar (tower inbound)"],
];

const Flow = ({ steps }: { steps: string[] }) => (
  <ol className="flex flex-wrap items-center gap-y-2">
    {steps.map((s, i) => (
      <li key={s} className="flex items-center">
        <span className="border border-[#1c4a3b] bg-[#0c1b15] px-3 py-1.5 text-xs text-[#d2fff0]">{s}</span>
        {i < steps.length - 1 && <span aria-hidden className="mx-1.5 text-[#2f8f6f]">›</span>}
      </li>
    ))}
  </ol>
);

function HowToModal({ onClose, initial }: { onClose: () => void; initial: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);

  return (
    <Modal title="How to play" onClose={onClose} wide>
      <div role="tablist" className="mb-6 flex gap-6 border-b border-[#14302a]">
        {TABS.map(([t, label]) => (
          <button
            key={t}
            role="tab"
            aria-selected={t === tab}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 pb-3 text-sm transition-colors ${focus} ${t === tab ? "border-mint text-white" : "border-transparent text-[#6d9582] hover:text-[#b4d0c3]"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="max-w-[68ch] space-y-5 text-sm leading-7 text-[#9bb5a8]">
        {tab === "basics" && (
          <>
            <p>Every instruction has three parts: <B>callsign</B>, <B>target</B> and <B>path</B>. Click an aircraft or its strip and the callsign fills in for you.</p>
            <div className="divide-y divide-[#14302a] border border-[#1c3b2d] bg-[#07100d]">
              {[
                ["IGO5112 27 K E N", "Taxi to the hold of 27 via K, E, N"],
                ["AIC131 PSHBK SE", "Push back facing south-east"],
                ["AKJ1103 27 CLRD TAKEOFF", "Cleared for takeoff"],
              ].map(([c, d]) => (
                <div key={c} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3">
                  <Code>{c}</Code>
                  <span className="text-xs">{d}</span>
                </div>
              ))}
            </div>
            <div>
              <h4 className="mb-2 font-medium text-white">Departures</h4>
              <Flow steps={["Pushback", "Taxi to runway hold", "Takeoff clearance"]} />
            </div>
            <div>
              <h4 className="mb-2 font-medium text-white">Arrivals</h4>
              <Flow steps={["Landing clearance", "Vacate runway", "Taxi to gate"]} />
            </div>
            <p>Mumbai has two crossing runways (09/27 and 14/32), so keep the junction clear. Press <kbd className="border border-[#1c4a3b] px-1.5 text-xs text-[#a7f3d9]">/</kbd> to jump to the command bar and <kbd className="border border-[#1c4a3b] px-1.5 text-xs text-[#a7f3d9]">↑</kbd> <kbd className="border border-[#1c4a3b] px-1.5 text-xs text-[#a7f3d9]">↓</kbd> to cycle through aircraft.</p>
          </>
        )}

        {tab === "commands" &&
          COMMANDS.map((g) => (
            <section key={g.group}>
              <h4 className="mb-2 font-medium text-white">{g.group}</h4>
              <dl className="grid grid-cols-[minmax(150px,200px)_1fr] gap-x-6 gap-y-2.5 border-t border-[#14302a] pt-3 max-sm:grid-cols-1 max-sm:gap-y-0.5">
                {g.rows.map(([c, d]) => (
                  <div key={c} className="contents">
                    <dt><Code>{c}</Code></dt>
                    <dd className="max-sm:mb-2.5">{d}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}

        {tab === "controls" && (
          <dl className="grid grid-cols-[130px_1fr] items-center gap-x-6 gap-y-3">
            {CONTROLS.map(([k, d]) => (
              <div key={k} className="contents">
                <dt><kbd className="inline-block border border-[#1c4a3b] bg-[#0c1b15] px-2 py-0.5 text-xs text-[#a7f3d9]">{k}</kbd></dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        )}

        {tab === "scoring" && (
          <div className="space-y-5">
            {[
              ["Every flight counts", "Each flight is scored when you're done with it: on-time pushback, short taxi, and on-time departure or parking."],
              ["Safety comes first", "Occupied-runway events, close air traffic and hard braking on the ground drop your score immediately and cap how high it can recover."],
              ["Be early, and be right", "Clearances issued early and correctly earn a small bonus. Early and wrong costs more than being careful."],
            ].map(([h, p]) => (
              <div key={h} className="border-l-2 border-[#1f5a45] pl-4">
                <h4 className="mb-1 font-medium text-white">{h}</h4>
                <p>{p}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ---------- settings ---------- */
function Slider({ label, k }: { label: string; k: "ui" | "radio" | "aircraft" }) {
  const { s, set } = useSettings();
  return (
    <label className="flex items-center gap-4 text-sm text-[#9bb5a8]">
      <span className="w-36 shrink-0">{label}</span>
      <input type="range" min={0} max={100} value={s[k]} aria-label={label} onChange={(e) => set({ [k]: +e.target.value } as Partial<Settings>)} className="flex-1 accent-[#4dcea5]" />
      <span className="w-10 text-right tabular-nums text-[#d2fff0]">{s[k]}%</span>
    </label>
  );
}

function SettingsModal({ onClose }: { onClose: () => void }) {
  const { s, set } = useSettings();
  return (
    <Modal title="Settings" meta="Changes apply instantly" onClose={onClose}>
      <Field label="Text size">
        <Seg value={s.text} onChange={(text) => set({ text })} options={[{ v: "small", label: "Small" }, { v: "normal", label: "Normal" }, { v: "big", label: "Big" }]} />
      </Field>
      <Field label="Display style">
        <Seg value={s.display} onChange={(display) => set({ display })} options={[{ v: "default", label: "Default" }, { v: "crt", label: "CRT screen" }]} />
      </Field>
      <Field label="Sound">
        <div className="space-y-4 border border-[#1c3b2d] bg-[#0a1611] p-4">
          <Slider label="Interface" k="ui" />
          <Slider label="Radio static" k="radio" />
          <Slider label="Aircraft" k="aircraft" />
          <div className="border-t border-[#14302a] pt-4">
            <Seg value={s.mute ? 1 : 0} onChange={(v) => set({ mute: v === 1 })} options={[{ v: 0, label: "Sound on" }, { v: 1, label: "Muted" }]} />
          </div>
        </div>
      </Field>
    </Modal>
  );
}

/* ---------- bug report ---------- */
function BugModal({ onClose, onSend }: { onClose: () => void; onSend?: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <Modal title="Report a bug" meta="The simulation is paused while this window is open" onClose={onClose}>
      <label htmlFor="bug-text" className="mb-2.5 block text-xs font-medium text-[#7fa391]">What went wrong?</label>
      <textarea
        id="bug-text"
        autoFocus
        rows={6}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Tell us what you were doing and what you expected to happen."
        className="w-full resize-none border border-[#1c3b2d] bg-[#07100d] p-3 text-sm leading-6 text-[#d6e6de] outline-none placeholder:text-[#4f6c5f] focus:border-mint"
      />
      <p className="mt-3 text-xs leading-5 text-[#6d9582]">The last few minutes of your session are attached automatically. No account or IP address is stored with the report.</p>
      <div className="mt-6 flex items-center justify-between border-t border-[#14302a] pt-5">
        <button className={ghost} onClick={onClose}>CANCEL</button>
        <button
          className={primary}
          disabled={!text.trim()}
          onClick={() => { onSend?.(text.trim()); onClose(); }}
        >
          SEND REPORT
        </button>
      </div>
    </Modal>
  );
}

/* ---------- host ---------- */
export function ModalHost({
  modal, onClose, onStart, onBug, howTab = "basics",
}: { modal: ModalKey; onClose: () => void; onStart?: (s: Session) => void; onBug?: (text: string) => void; howTab?: Tab }) {
  switch (modal) {
    case "airport": return <AirportModal onClose={onClose} onStart={onStart!} />;
    case "how": return <HowToModal onClose={onClose} initial={howTab} />;
    case "settings": return <SettingsModal onClose={onClose} />;
    case "bug": return <BugModal onClose={onClose} onSend={onBug} />;
    case "about": return <DocDialog {...DOCS.about} onClose={onClose} />;
    case "contact": return <DocDialog {...DOCS.contact} onClose={onClose} />;
    case "support": return <DocDialog {...DOCS.support} onClose={onClose} />;
  }
}