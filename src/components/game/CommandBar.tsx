import { useState, type Ref } from "react";
import type { Flight } from "../../data/mock";

const TARGETS = ["TAXI RWY", "PSHBK", "START", "STBY", "GATE", "STAND", "CLRD TAKEOFF", "CLRD LAND", "LINE UP", "LINE UP BHND", "VCTE", "CROSS", "BKTRK", "HOLD", "RESUME", "GO AROUND", "CONTINUE", "EXPD"];
const NO_ARG = new Set(["START", "STBY", "HOLD", "RESUME", "GO AROUND", "CONTINUE", "EXPD"]);

const field = "border border-[#1c3b2d] bg-[#10251c] px-3 py-2 text-xs tracking-[0.1em] text-[#c4d4cc] outline-none focus:border-[#50d3a8]";
const label = "mb-1 block text-[0.5625rem] tracking-[0.25em] text-[#6d9582]";

export default function CommandBar({ flights, selected, onSelect, onSend, inputRef }: {
  flights: Flight[]; selected: string; onSelect: (c: string) => void;
  onSend: (callsign: string, text: string) => void; inputRef: Ref<HTMLInputElement>;
}) {
  const [target, setTarget] = useState(TARGETS[0]);
  const [path, setPath] = useState("");
  const noArg = NO_ARG.has(target);

  const submit = () => {
    if (!selected) return;
    const text = [target === "TAXI RWY" ? "" : target, noArg ? "" : path.trim().toUpperCase()].filter(Boolean).join(" ");
    onSend(selected, text);
    setPath("");
  };

  return (
    <div className="z-10 flex items-end gap-3 border-t border-[#1c3b2d] bg-[#060d0a] px-4 py-3">
      <div>
        <span className={label}>CALLSIGN</span>
        <select className={`${field} w-36`} value={selected} onChange={(e) => onSelect(e.target.value)}>
          <option value="">—</option>
          {flights.map((f) => <option key={f.callsign}>{f.callsign}</option>)}
        </select>
      </div>
      <div>
        <span className={label}>TARGET</span>
        <select className={`${field} w-44`} value={target} onChange={(e) => setTarget(e.target.value)}>
          {TARGETS.map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div className="flex-1">
        <span className={label}>PATH</span>
        <input
          ref={inputRef}
          value={path}
          disabled={noArg}
          onChange={(e) => setPath(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder={noArg ? "—" : "e.g. 27 K E N"}
          className={`${field} w-full uppercase disabled:opacity-40`}
        />
      </div>
      <button onClick={submit} disabled={!selected} className="bg-mint px-6 py-2 text-xs font-bold tracking-[0.25em] text-[#03110c] transition hover:bg-[#72e5bf] disabled:opacity-40">
        SEND
      </button>
    </div>
  );
}