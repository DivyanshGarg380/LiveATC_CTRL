import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { CornerDownLeft, MapPin, Pin } from "lucide-react";
import { COLUMNS, type Flight, type Sched } from "../../data/mock";
import { activeRwy, altim, metar, windStr, type Wx } from "../../data/weather";

export type LogLine = { t: string; who: "TWR" | "PLT" | "SYS"; text: string };

export function Panel({ title, children, className = "", head, defaultOpen = true }: { title: ReactNode; children: ReactNode; className?: string; head?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section style={open ? undefined : { height: "auto" }} className={`pointer-events-auto flex min-h-0 flex-col border bg-[#050b09]/90 border-[#142a20] backdrop-blur-md shadow-[0_8px_30px_rgba(0,0,0,0.45)] ${className}`}>
      <header className="flex items-center justify-between px-3 py-1.5">
        <h3 className="text-[10px] font-bold tracking-[0.25em] text-[#9bafa6]">{title}</h3>
        <div className="flex items-center gap-2 text-[#6d9582]">
          {head}
          <button onClick={() => setOpen(!open)} aria-label="Collapse panel" className="hover:text-mint"><Pin size={12} className={open ? "" : "rotate-45"} /></button>
          <MapPin size={12} />
        </div>
      </header>
      {open && children}
    </section>
  );
}

const Chip = ({ children, solid }: { children: ReactNode; solid?: boolean }) => (
  <span className={`px-1.5 py-px text-[10px] font-bold tracking-wide ${solid ? "bg-[#2a3a34] text-[#c4d4cc]" : "border border-[#3a4a43] text-[#9bafa6]"}`}>{children}</span>
);

/* ---------------- strips ---------------- */
const detail = (f: Flight) => {
  const path = f.route ? f.route.split(" ").join(" → ") + " → " + f.rwy : "";
  switch (f.status) {
    case "AT STAND":
    case "PUSHBACK": return `STAND ${f.parking} · ${f.status}`;
    case "FINAL": return `ILS ${f.rwy} · ${f.gs} KTS · ${f.alt} FT`;
    case "LINE UP":
    case "TAKEOFF": return `RWY ${f.rwy} · ${f.status}`;
    default: return `${path}${path ? "   " : ""}${f.gs} KTS · ${f.alt} FT`;
  }
};

export function Strips({ flights, selected, onSelect }: { flights: Flight[]; selected: string; onSelect: (c: string) => void }) {
  return (
    <Panel title="STRIPS" className="h-[180px] w-[44%] min-w-[520px]">
      <div className="grid min-h-0 flex-1 grid-cols-4 border-t border-[#15291f]">
        {COLUMNS.map((c) => (
          <div key={c.name} className="min-h-0 overflow-y-auto border-l border-[#15291f] first:border-l-0">
            <div className="px-3 py-2 text-[10px] font-bold tracking-[0.2em] text-[#9bafa6]">{c.name}</div>
            {flights.filter((f) => c.states.includes(f.status)).map((f) => (
              <button key={f.callsign} onClick={() => onSelect(f.callsign)}
                className={`block w-full border-t border-[#10201a] px-3 py-2.5 text-left hover:bg-[#0d1a15] ${selected === f.callsign ? "bg-[#10251c]" : ""}`}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <b className="mr-1 text-sm tracking-wide text-[#e5efeb]">{f.callsign}</b>
                  <Chip>{f.type}</Chip>
                </div>
                <div className="mt-1.5 truncate text-[11px] tracking-wide text-mint">{detail(f)}</div>
              </button>
            ))}
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ---------------- schedule ---------------- */
const Delta = ({ v }: { v: string }) => (v ? <span className={v.startsWith("-") ? "text-mint" : "text-[#e5614f]"}>{v}</span> : null);

function SchedCol({ title, rows, arr }: { title: string; rows: Sched[]; arr?: boolean }) {
  return (
    <div className="min-h-0 overflow-y-auto border-l border-[#15291f] first:border-l-0">
      <div className="sticky top-0 bg-[#050b09] px-3 py-2 text-[10px] font-bold tracking-[0.2em] text-[#9bafa6]">{title}</div>
      {rows.map((r) => (
        <div key={r.callsign} className="px-3 py-1.5 text-[11px] even:bg-[#0a120f]">
          <div className="flex items-center gap-2">
            <b className="text-[13px] tracking-wide text-[#e5efeb]">{r.callsign}</b>
            <Chip>{r.type}</Chip>
            <span className="text-[#9bafa6]">{r.from} → {r.to}</span>
            <span className="ml-auto text-[#9bafa6]">{r.spot}</span>
          </div>
          <div className="mt-0.5 flex gap-3 text-[#65766e]">
            <span>O/B <span className="text-[#9bafa6]">{r.ob || "--:--"}</span> <Delta v={r.obD} /></span>
            <span>{arr ? "ETA" : "ETD"} <span className="text-[#9bafa6]">{r.t}</span> <Delta v={r.tD} /></span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Schedule({ dep, arr }: { dep: Sched[]; arr: Sched[] }) {
  return (
      <Panel title="SCHEDULE" defaultOpen={false} className="h-[240px] w-[400px] shrink-0">
        <div className="grid min-h-0 flex-1 grid-cols-2 border-t border-[#15291f]">
        <SchedCol title="DEPARTURES" rows={dep} />
        <SchedCol title="ARRIVALS" rows={arr} arr />
      </div>
    </Panel>
  );
}

/* ---------------- radio ---------------- */
export function Radio({ log, flights, value, onChange, onSubmit, inputRef }: {
  log: LogLine[]; flights: Flight[]; value: string; onChange: (v: string) => void; onSubmit: () => void; inputRef: Ref<HTMLInputElement>;
}) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [log]);
  const trailing = /\s$/.test(value);
  const toks = value.trim() ? value.trim().split(/\s+/) : [];
  const hint = !value ? "[CALLSIGN]" : trailing ? (toks.length === 1 ? "[TARGET]" : "[PATH]") : "";
  const sugg = toks.length === 1 && !trailing ? flights.filter((f) => f.callsign.startsWith(toks[0]) && f.callsign !== toks[0]).slice(0, 5) : [];

  return (
    <Panel title="RADIO" className="h-[170px] w-[360px] shrink-0">
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto border-t border-[#15291f] px-3 py-2 text-xs">
        {log.map((l, i) => (
          <p key={i} className={l.who === "TWR" ? "text-mint" : l.who === "PLT" ? "text-[#f5c842]" : "text-[#e5614f]"}>
            <span className="mr-2 text-[#65766e]">{l.t}</span>{l.who === "PLT" ? "↳ " : ""}{l.text}
          </p>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="relative flex items-center gap-2 border-t border-[#15291f] px-3 py-2">
        {sugg.length > 0 && (
          <ul className="absolute bottom-full left-3 mb-1 border border-[#1c3b2d] bg-[#07100d] text-xs">
            {sugg.map((f) => (
              <li key={f.callsign}><button type="button" onClick={() => onChange(f.callsign + " ")} className="block w-full px-3 py-1 text-left text-[#c4d4cc] hover:bg-[#10251c]">{f.callsign} <span className="text-[#6d9582]">{f.type}</span></button></li>
            ))}
          </ul>
        )}
        <span className="text-[#6d9582]">&gt;</span>
        <div className="relative flex-1 text-sm tracking-wide">
          <span aria-hidden className="pointer-events-none absolute inset-0 whitespace-pre text-[#3c5a4d]"><span className="invisible">{value}</span>{hint}</span>
          <input
            ref={inputRef} value={value} spellCheck={false} autoComplete="off"
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            onKeyDown={(e) => { if (e.key === "Tab" && sugg[0]) { e.preventDefault(); onChange(sugg[0].callsign + " "); } if (e.key === "Escape") (e.target as HTMLInputElement).blur(); }}
            className="relative w-full bg-transparent text-[#e5efeb] outline-none"
          />
        </div>
        <button type="submit" aria-label="Send" className="border border-mint px-3 py-1 text-mint hover:bg-mint hover:text-[#03110c]"><CornerDownLeft size={14} /></button>
      </form>
    </Panel>
  );
}

/* ---------------- radar ---------------- */
export function RadarMini({ flights }: { flights: Flight[] }) {
  const fin = flights.filter((f) => f.status === "FINAL");
  return (
    <Panel title="RADAR" className="h-[170px] w-[170px] shrink-0">
      <svg viewBox="0 0 245 190" className="min-h-0 bg-black">
        <g stroke="#3c5a4d" strokeWidth="1.5"><line x1="62" y1="55" x2="142" y2="55" /><line x1="102" y1="49" x2="102" y2="61" /></g>
        <g fill="#9bafa6" fontSize="9" fontWeight="700"><text x="44" y="58">09</text><text x="148" y="58">27</text></g>
        {fin.map((f, i) => (
          <g key={f.callsign} transform={`translate(${178 + i * 4} ${55 + i * 50})`}>
            <path d="M-6 0 L2 -3 L2 3Z" fill="#6d9582" />
            <text x="-26" y="14" fill="#6d9582" fontSize="8">{f.callsign}</text>
            <text x="-26" y="23" fill="#3c5a4d" fontSize="8">{String(f.gs).padStart(3, "0")} {String(Math.round(f.alt / 100)).padStart(3, "0")}</text>
          </g>
        ))}
      </svg>
    </Panel>
  );
}

/* ---------------- atis / metar ---------------- */
export function AtisPanel({ now, wx }: { now: Date; wx: Wx }) {
  const p2 = (n: number) => String(n).padStart(2, "0");
  const dd = p2(now.getUTCDate()), hh = p2(now.getUTCHours()), mm = p2(now.getUTCMinutes());
  const date = `${dd}/${now.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }).toUpperCase()}`;
  const rwy = activeRwy(wx);
  return (
    <Panel
      className="h-[170px] w-[220px] shrink-0"
      title={<span className="text-sm tracking-wide text-[#e5efeb]">{hh} {mm}Z <span className="text-mint">&gt;</span></span>}
      head={<span className="mr-2 text-[11px] tracking-wide text-[#9bafa6]">{date}</span>}
    >
      <div className="min-h-0 flex-1 overflow-y-auto border-t border-[#15291f] p-3">
        <div className="flex items-center gap-4">
          <svg viewBox="0 0 60 60" className="h-14 w-14 shrink-0">
            <circle cx="30" cy="30" r="26" fill="none" stroke="#26352f" />
            <path d="M30 12 L34 32 L30 27 L26 32Z" fill="#4dcea5" transform={`rotate(${wx.dir} 30 30)`} />
          </svg>
          <div className="text-[13px] leading-snug text-[#c4d4cc]">
            <div className="text-base font-bold tracking-wide text-[#e5efeb]">{String(wx.dir).padStart(3, "0")}° / {wx.spd} KTS{wx.gust ? ` G${wx.gust}` : ""}</div>
            <div>{wx.vis >= 9999 ? 9999 : wx.vis} · {[wx.wx, wx.clouds].filter(Boolean).join(" ")}</div>
            <div>{wx.temp}/{wx.dew} · Q{wx.qnh} {altim(wx)}</div>
          </div>
        </div>
        <div className="mt-3 border-t border-[#15291f] pt-2 text-[10px] leading-relaxed text-[#9bafa6]">
          {metar(wx, dd, hh, mm).replace(windStr(wx), "")}
          <b className="text-[#e5efeb]"> {windStr(wx)}</b>
        </div>
        <div className="mt-2 hidden border-t border-[#15291f] pt-2 text-[10px] leading-relaxed text-[#9bafa6] xl:block">
          VABB ARR ATIS A<br />{hh}{mm}Z<br /><b className="text-[#e5efeb]">RWY {rwy}</b> IN USE. EXP ILS RWY {rwy}. TRANS ALT 4000. ATIS 126.4
        </div>
      </div>
    </Panel>
  );
}