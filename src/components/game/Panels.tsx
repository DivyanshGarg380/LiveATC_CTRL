import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Flight } from "../../data/mock";

export type LogLine = { t: string; who: "TWR" | "PLT" | "SYS"; text: string };

const COLOR: Record<string, string> = {
  "AT STAND": "#65766e", PUSHBACK: "#9bafa6", TAXI: "#4dcea5", HOLDING: "#f5c842",
  FINAL: "#f5c842", LANDED: "#4dcea5", VACATING: "#63e9ba",
};

export const Panel = ({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) => (
  <section className={`flex flex-col border border-[#1c3b2d] bg-[#07100d]/90 backdrop-blur ${className}`}>
    <h3 className="border-b border-[#1c3b2d] px-3 py-2 text-[0.625rem] tracking-[0.25em] text-[#6d9582]">{title}</h3>
    {children}
  </section>
);

export function Strips({ flights, selected, onSelect }: { flights: Flight[]; selected: string; onSelect: (c: string) => void }) {
  return (
    <Panel title="STRIPS" className="min-h-0 flex-1">
      <div className="flex-1 overflow-y-auto">
        {flights.map((f) => (
          <button
            key={f.callsign}
            onClick={() => onSelect(f.callsign)}
            className={`flex w-full items-center gap-3 border-b border-[#10251c] px-3 py-2 text-left transition hover:bg-[#10251c] ${selected === f.callsign ? "bg-[#10251c]" : ""}`}
          >
            <span className="h-8 w-1" style={{ background: COLOR[f.status] ?? "#9bafa6" }} />
            <span className="flex-1">
              <span className="block text-sm font-bold tracking-wide text-[#e5efeb]">{f.callsign} <span className="font-normal text-[#6d9582]">{f.type}</span></span>
              <span className="block text-[0.625rem] tracking-[0.15em] text-[#9bafa6]">{f.status} · {f.kind === "DEP" ? "STAND" : "GATE"} {f.parking}</span>
            </span>
            <span className="text-[0.625rem] text-[#6d9582]">{f.time}Z</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}

export function Schedule({ flights }: { flights: Flight[] }) {
  const [tab, setTab] = useState<"DEP" | "ARR">("DEP");
  return (
    <Panel title="SCHEDULE">
      <div className="flex border-b border-[#1c3b2d] text-[0.625rem] font-bold tracking-[0.2em]">
        {(["DEP", "ARR"] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 py-2 ${tab === k ? "bg-[#10251c] text-mint" : "text-[#6d9582] hover:text-[#9bafa6]"}`}>
            {k === "DEP" ? "DEPARTURES" : "ARRIVALS"}
          </button>
        ))}
      </div>
      <div className="max-h-44 overflow-y-auto">
        {flights.filter((f) => f.kind === tab).map((f) => (
          <div key={f.callsign} className="flex justify-between px-3 py-1.5 text-xs text-[#9bafa6]">
            <span className="font-bold text-[#c4d4cc]">{f.time}Z</span>
            <span>{f.callsign}</span>
            <span className="text-[#6d9582]">{f.route}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function Radio({ log }: { log: LogLine[] }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [log]);
  return (
    <Panel title="RADIO" className="min-h-0 flex-1">
      <div className="flex-1 space-y-1 overflow-y-auto p-3 text-xs">
        {log.map((l, i) => (
          <p key={i} className={l.who === "TWR" ? "text-mint" : l.who === "PLT" ? "text-[#f5c842]" : "text-[#6d9582]"}>
            <span className="mr-2 text-[#65766e]">{l.t}</span>{l.text}
          </p>
        ))}
        <div ref={end} />
      </div>
    </Panel>
  );
}

export function Weather({ weather }: { weather: string }) {
  const rows: [string, string][] = [
    ["WIND", "270° / 12 KT"], ["TEMP", "31 °C"], ["QNH", "1008"], ["RWY IN USE", "27"], ["ATIS", "A"], ["WX", weather],
  ];
  return (
    <Panel title="WIND · TEMP">
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 p-3 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <span className="text-[#6d9582]">{k}</span>
            <span className="text-right font-bold text-[#c4d4cc]">{v}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}