import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { CornerDownLeft, MapPin, Pin } from "lucide-react";
import { COLUMNS, type Flight, type Sched } from "../../data/mock";
import { altim, metar, windStr, activeRwy, type Wx } from "../../data/weather";

export type LogLine = { t: string; who: "TWR" | "PLT" | "SYS"; text: string };

export function Panel({ title, children, className = "", head, defaultOpen = true }: { title: ReactNode; children: ReactNode; className?: string; head?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section
      style={open ? undefined : { height: "auto" }}
      className={`pointer-events-auto flex min-h-0 flex-col rounded-[2px] border border-[#171d1a] bg-[#0a0f0d]/80 ${className}`}
    >
      <header className="flex items-center justify-between px-3 py-2">
        <h3 className="text-[10px] font-bold tracking-[0.2em] text-[#7d8883]">{title}</h3>
        <div className="flex items-center gap-2 text-[#59635e]">
          {head}
          <button onClick={() => setOpen(!open)} aria-label="Collapse panel" className="hover:text-[#9aa5a0]"><Pin size={11} className={open ? "" : "rotate-45"} /></button>
          <MapPin size={11} />
        </div>
      </header>
      {open && children}
    </section>
  );
}

const Chip = ({ children, solid }: { children: ReactNode; solid?: boolean }) => (
  <span className={`rounded-[2px] px-1 text-[10px] font-semibold leading-[15px] ${solid ? "bg-[#6b7470] text-[#0c110f]" : "border border-[#3a423f] text-[#8b9591]"}`}>{children}</span>
);

/** deterministic mock squawk (octal digits) */
export const squawk = (cs: string) => {
  let h = 0;
  for (const c of cs) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return [0, 1, 2, 3].map((i) => (h >> (i * 3)) & 7).join("");
};

/* ---------------- strip bay ---------------- */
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
    <Panel title="STRIPS" className="h-[160px] w-[600px] max-w-[34vw]">
      <div className="grid min-h-0 flex-1 grid-cols-4 border-t border-[#171d1a]">
        {COLUMNS.map((c) => (
          <div key={c.name} className="min-h-0 overflow-y-auto border-l border-[#171d1a] first:border-l-0 [scrollbar-width:none]">
            <div className="sticky top-0 z-10 bg-[#0a0f0d] px-3 py-1.5 text-[9px] font-bold tracking-[0.2em] text-[#7d8883]">{c.name}</div>
            {flights.filter((f) => c.states.includes(f.status)).map((f) => (
              <button key={f.callsign} onClick={() => onSelect(f.callsign)}
                className={`block w-full px-3 py-1.5 text-left ${selected === f.callsign ? "bg-white/[0.05]" : "even:bg-white/[0.025]"}`}>
                <div className="flex items-center gap-1 whitespace-nowrap">
                  <b className="mr-0.5 text-[13px] tracking-wide text-[#b4bdb9]">{f.callsign}</b>
                  <Chip>{f.type}</Chip>
                  <Chip>{f.wake}</Chip>
                  {f.sid && <Chip solid>{f.sid}</Chip>}
                  <Chip solid>{f.rwy}</Chip>
                </div>
                <div className="mt-0.5 truncate text-[10px] text-[#4f9d7e]">{detail(f)}</div>
              </button>
            ))}
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ---------------- schedule ---------------- */
const Delta = ({ v }: { v: string }) => (v ? <span className={v.startsWith("-") ? "text-[#4f9d7e]" : "text-[#b0614f]"}>{v}</span> : null);

function SchedCol({ title, rows, arr }: { title: string; rows: Sched[]; arr?: boolean }) {
  return (
    <div className="min-h-0 overflow-y-auto border-l border-[#171d1a] first:border-l-0 [scrollbar-width:thin] [scrollbar-color:#2a322e_transparent]">
      <div className="sticky top-0 z-10 bg-[#0a0f0d] px-3 py-1.5 text-[9px] font-bold tracking-[0.2em] text-[#7d8883]">{title}</div>
      {rows.map((r) => (
        <div key={r.callsign} className="px-3 py-1 text-[10px] text-[#59635e] even:bg-white/[0.025]">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <b className="text-[12px] tracking-wide text-[#b4bdb9]">{r.callsign}</b>
            <Chip>{r.type}</Chip>
            <span className="truncate text-[#6f7a75]">{r.from} → {r.to}</span>
            <span className="ml-auto text-[#7d8883]">{r.spot}</span>
          </div>
          <div className="mt-0.5 flex gap-3 whitespace-nowrap">
            <span>O/B <b className="font-semibold text-[#9aa5a0]">{r.ob || "--:--"}</b> <Delta v={r.obD} /></span>
            <span>{arr ? "ETA" : "ETD"} <b className="font-semibold text-[#9aa5a0]">{r.t}</b> <Delta v={r.tD} /></span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Schedule({ dep, arr }: { dep: Sched[]; arr: Sched[] }) {
  return (
    <Panel title="SCHEDULE" className="ml-auto h-[160px] w-[460px] max-w-[30vw] shrink-0">
      <div className="grid min-h-0 flex-1 grid-cols-2 border-t border-[#171d1a]">
        <SchedCol title="DEPARTURES" rows={dep} />
        <SchedCol title="ARRIVALS" rows={arr} arr />
      </div>
    </Panel>
  );
}

/* ---------------- radio ---------------- */
export function Radio({ log, flights, value, onChange, onSubmit, inputRef, freq }: {
  log: LogLine[]; flights: Flight[]; value: string; onChange: (v: string) => void; onSubmit: () => void; inputRef: Ref<HTMLInputElement>; freq: string;
}) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [log]);
  const trailing = /\s$/.test(value);
  const toks = value.trim() ? value.trim().split(/\s+/) : [];
  const hint = !value ? "[CALLSIGN]" : trailing ? (toks.length === 1 ? "[TARGET]" : "[PATH]") : "";
  const sugg = toks.length === 1 && !trailing ? flights.filter((f) => f.callsign.startsWith(toks[0]) && f.callsign !== toks[0]).slice(0, 5) : [];

  return (
    <Panel title="RADIO" className="h-[190px] w-[390px] shrink-0" head={<span className="text-[10px] font-bold tracking-wider text-mint">{freq}</span>}>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto border-t border-[#15291f] px-3.5 py-2.5 text-xs">
        {log.length === 0 && <p className="text-[11px] text-[#3c5a4d]">FREQUENCY QUIET</p>}
        {log.map((l, i) => (
          <p key={i} className={l.who === "TWR" ? "text-[#9fe8cf]" : l.who === "PLT" ? "text-[#f5c842]" : "text-[#e5614f]"}>
            <span className="mr-2 text-[#557467]">{l.t}</span>
            {l.who === "TWR" && <b className="mr-1.5 text-mint">TWR</b>}
            {l.who === "PLT" && <b className="mr-1.5">↳</b>}
            {l.text}
          </p>
        ))}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="relative flex items-center gap-2 border-t border-[#15291f] px-3.5 py-2.5">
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

/* ---------------- atis / metar ---------------- */
export function AtisPanel({ now, wx }: { now: Date; wx: Wx }) {
  const p2 = (n: number) => String(n).padStart(2, "0");
  const dd = p2(now.getUTCDate()), hh = p2(now.getUTCHours()), mm = p2(now.getUTCMinutes());
  const date = `${dd}/${now.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }).toUpperCase()}`;
  const rwy = activeRwy(wx);
  return (
    <Panel
      className="h-[190px] w-[270px] shrink-0"
      title={<span className="text-xs tracking-wide text-[#e5efeb]">ATIS A · {hh}{mm}Z</span>}
      head={<span className="mr-2 text-[11px] tracking-wide text-[#9bafa6]">{date}</span>}
    >
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto border-t border-[#15291f] px-3.5 py-3 text-[10px] leading-relaxed text-[#9bafa6]">
        <div>
          {metar(wx, dd, hh, mm).replace(windStr(wx), "")}
          <b className="text-[#e5efeb]"> {windStr(wx)}</b>
        </div>
        <div className="border-t border-[#15291f] pt-2">
          <b className="text-[#e5efeb]">RWY {rwy}</b> IN USE. EXP ILS RWY {rwy}. QNH {wx.qnh} ({altim(wx)}). TRANS ALT 4000. ATIS 126.4
        </div>
      </div>
    </Panel>
  );
}

/* ---------------- status strip (frequencies / runway / wind / clocks) ---------------- */
const FREQS: [string, string][] = [["TWR", "118.1"], ["GND", "121.9"], ["DEL", "121.85"], ["ATIS", "126.4"]];

export function StatusStrip({ now, wx, rwy, occupied, freq, onFreq }: { now: Date; wx: Wx; rwy: string; occupied: boolean; freq: string; onFreq: (f: string) => void }) {
  const p2 = (n: number) => String(n).padStart(2, "0");
  const ist = new Date(now.getTime() + 5.5 * 3600e3);
  return (
    <div className="absolute inset-x-0 top-8 z-30 flex h-7 items-center gap-6 border-b border-[#10251c] bg-[#050a08]/90 px-3 text-[10px] tracking-[0.15em] text-[#6d9582] backdrop-blur">
      <div className="flex items-center gap-1">
        {FREQS.map(([n, f]) => (
          <button key={n} onClick={() => onFreq(n)} className={`px-2 py-0.5 ${freq === n ? "bg-[#10251c] text-mint" : "hover:text-[#9bafa6]"}`}>
            {n} <b>{f}</b>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <i className={`h-2 w-2 rounded-full ${occupied ? "animate-pulse bg-[#e5614f]" : "bg-mint"}`} />
        RWY {rwy} <b className={occupied ? "text-[#e5614f]" : "text-[#c4d4cc]"}>{occupied ? "OCCUPIED" : "CLEAR"}</b>
      </div>
      <div className="ml-auto flex items-center gap-6">
        <span>WIND <b className="text-[#c4d4cc]">{String(wx.dir).padStart(3, "0")}/{p2(wx.spd)}{wx.gust ? ` G${wx.gust}` : ""} KT</b></span>
        <span>VIS <b className="text-[#c4d4cc]">{wx.vis >= 9999 ? "10 KM+" : `${wx.vis} M`}</b></span>
        <span>QNH <b className="text-[#c4d4cc]">{wx.qnh}</b></span>
        <span>UTC <b className="text-[#e5efeb]">{p2(now.getUTCHours())}:{p2(now.getUTCMinutes())}:{p2(now.getUTCSeconds())}Z</b></span>
        <span>IST <b className="text-[#c4d4cc]">{p2(ist.getUTCHours())}:{p2(ist.getUTCMinutes())}</b></span>
      </div>
    </div>
  );
}