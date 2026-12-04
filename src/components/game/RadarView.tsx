import { useEffect, useRef, useState } from "react";
import type { Flight } from "../../data/mock";
import { ARP, EXTRA_TARGETS, FIXES, type Target } from "../../data/radar";
import { Panel } from "./Panels";

const RANGE = 20; // NM, fixed
const fl = (ft: number) => (ft < 4000 ? String(ft) : "FL" + String(Math.round(ft / 100)).padStart(3, "0"));
const dir = (h: number): [number, number] => [Math.sin((h * Math.PI) / 180), Math.cos((h * Math.PI) / 180)]; // east, north
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

type T = Target & { tower: boolean };

export default function RadarView({ flights, selected, onSelect }: { flights: Flight[]; selected: string; onSelect: (c: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [sz, setSz] = useState({ w: 1200, h: 700 });

  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSz({ w: el.clientWidth || 1, h: el.clientHeight || 1 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const R = Math.min(sz.w, sz.h) / 2 - 30, k = R / RANGE, cx = sz.w / 2, cy = sz.h / 2;
  const P = (x: number, y: number): [number, number] => [cx + x * k, cy - y * k];
  const inside = (x: number, y: number) => Math.hypot(x, y) <= RANGE * 1.02;
  const [ax, ay] = P(ARP.x, ARP.y);
  const [ox, oy] = dir(91); // ILS 27 extended centreline runs out to the east

  // already handed over to tower: established on the ILS 27 final
  const tower: T[] = flights.filter((f) => f.status === "FINAL").map((f) => ({
    callsign: f.callsign, type: f.type, x: ARP.x + Math.max(0, (f.alt - 39) / 318), y: ARP.y, hdg: 271, gs: f.gs, alt: f.alt, tower: true,
  }));
  const app: T[] = EXTRA_TARGETS.map((t) => ({ ...t, tower: false }));
  const targets = [...app, ...tower];

  const inbound = tower.map((t) => {
    const d = t.x - ARP.x;
    return { ...t, d, eta: Math.round((d / t.gs) * 3600) };
  }).sort((a, b) => a.d - b.d);

  const runway = (hdg: number, nm: number, key: string) => {
    const [dx, dy] = dir(hdg);
    return <line key={key} x1={ax - dx * nm * k} y1={ay + dy * nm * k} x2={ax + dx * nm * k} y2={ay - dy * nm * k} stroke="#cdd9d3" strokeWidth={2.5} />;
  };

  return (
    <div ref={box} className="absolute inset-0 top-7 bg-[#020504]">
      <svg width={sz.w} height={sz.h} className="absolute inset-0">
        <defs>
          <linearGradient id="sweep-g" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#4dcea5" stopOpacity="0" />
            <stop offset="1" stopColor="#4dcea5" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        {[5, 10, 15, 20].map((nm) => (
          <g key={nm}>
            <circle cx={cx} cy={cy} r={nm * k} fill="none" stroke={nm === 20 ? "#1d3a30" : "#10251c"} />
            <text x={cx + 4} y={cy - nm * k - 3} fontSize={9} fill="#3c5a4d">{nm}</text>
          </g>
        ))}
        {Array.from({ length: 36 }, (_, i) => {
          const [dx, dy] = dir(i * 10), len = i % 3 === 0 ? 10 : 5;
          return <line key={i} x1={cx + dx * R} y1={cy - dy * R} x2={cx + dx * (R - len)} y2={cy - dy * (R - len)} stroke="#26352f" />;
        })}
        {[0, 90, 180, 270].map((h) => {
          const [dx, dy] = dir(h);
          return <text key={h} x={cx + dx * (R + 14)} y={cy - dy * (R + 14)} fontSize={10} fill="#557467" textAnchor="middle" dominantBaseline="central">{["N", "E", "S", "W"][h / 90]}</text>;
        })}

        {/* sweep */}
        <g className="radar-sweep" style={{ transformOrigin: `${cx}px ${cy}px` }}>
          <path d={`M${cx} ${cy} L${cx + R} ${cy} A${R} ${R} 0 0 0 ${cx + R * Math.cos(-0.5)} ${cy + R * Math.sin(-0.5)}Z`} fill="url(#sweep-g)" transform={`rotate(-90 ${cx} ${cy})`} opacity={0.9} />
          <line x1={cx} y1={cy} x2={cx} y2={cy - R} stroke="#4dcea5" strokeOpacity={0.5} />
        </g>

        {/* ILS 27 */}
        <line x1={ax} y1={ay} x2={ax + ox * RANGE * k} y2={ay - oy * RANGE * k} stroke="#3c8b70" strokeDasharray="6 4" />
        {Array.from({ length: RANGE }, (_, i) => {
          const px = ax + ox * (i + 1) * k, py = ay - oy * (i + 1) * k, big = (i + 1) % 5 === 0;
          return <line key={i} x1={px} y1={py - (big ? 5 : 3)} x2={px} y2={py + (big ? 5 : 3)} stroke="#3c8b70" />;
        })}
        <text x={ax + ox * 17.5 * k} y={ay - 12} fontSize={9} fill="#3c8b70" textAnchor="middle">ILS 27 · ISCZ 110.3 · 271°</text>
        {runway(91, 0.93, "r1")}{runway(136, 0.78, "r2")}

        {FIXES.filter((f) => inside(f.x, f.y)).map((f) => {
          const [x, y] = P(f.x, f.y);
          return (
            <g key={f.n} fill="none" stroke="#4a6f60">
              {f.k === "hold" ? <><circle cx={x} cy={y} r={5} /><circle cx={x} cy={y} r={1.5} fill="#4a6f60" /></>
                : f.k === "vor" ? <rect x={x - 4} y={y - 4} width={8} height={8} transform={`rotate(45 ${x} ${y})`} />
                : <path d={`M${x} ${y - 5}L${x + 4.5} ${y + 3.5}L${x - 4.5} ${y + 3.5}Z`} />}
              <text x={x + 8} y={y + 3} fontSize={9} fill="#557467" stroke="none">{f.n}</text>
            </g>
          );
        })}

        {targets.filter((t) => inside(t.x, t.y)).map((t) => {
          const on = t.callsign === selected;
          const col = on ? "#ffe07a" : t.tower ? "#4dcea5" : "#6d9582";
          const [x, y] = P(t.x, t.y), [dx, dy] = dir(t.hdg), l = (t.gs / 60) * k;
          return (
            <g key={t.callsign} className="cursor-pointer" onClick={() => onSelect(t.callsign)}>
              {t.tower && <circle cx={x} cy={y} r={9} fill="none" stroke="#4dcea5" strokeWidth={1.2} className="ping-ring" />}
              <circle cx={x} cy={y} r={12} fill="transparent" />
              <line x1={x} y1={y} x2={x + dx * l} y2={y - dy * l} stroke={col} strokeOpacity={0.6} />
              <rect x={x - 3.5} y={y - 3.5} width={7} height={7} fill={t.tower ? col : "none"} fillOpacity={0.25} stroke={col} strokeWidth={1.5} />
              <line x1={x + 4} y1={y - 4} x2={x + 16} y2={y - 16} stroke={col} strokeOpacity={0.5} />
              <text x={x + 19} y={y - 17} fontSize={10} fontWeight={700} fill={col}>{t.callsign}</text>
              <text x={x + 19} y={y - 6} fontSize={9} fill="#9bafa6">{t.type} {fl(t.alt)}</text>
              <text x={x + 19} y={y + 4} fontSize={9} fill={t.tower ? "#4dcea5" : "#557467"}>{t.gs} KT · {t.tower ? "TWR 118.1" : "APP"}</text>
            </g>
          );
        })}
      </svg>

      <div className="absolute left-3 top-3 z-10 flex w-[300px] flex-col gap-3">
        <Panel title="TOWER INBOUND" head={<span className="text-[10px] tracking-wider text-mint">HANDED OVER</span>}>
          <div className="border-t border-[#15291f]">
            {inbound.length === 0 && <p className="px-3.5 py-3 text-[11px] text-[#557467]">NO TRAFFIC ON FREQUENCY</p>}
            {inbound.map((t) => (
              <button key={t.callsign} onClick={() => onSelect(t.callsign)}
                className={`block w-full border-t border-[#10201a] px-3.5 py-2.5 text-left first:border-t-0 hover:bg-[#0d1a15] ${selected === t.callsign ? "bg-[#10251c]" : ""}`}>
                <div className="flex items-center gap-2">
                  <i className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" />
                  <b className="text-sm tracking-wide text-[#e5efeb]">{t.callsign}</b>
                  <span className="text-[10px] text-[#6d9582]">{t.type}</span>
                  <span className="ml-auto text-[11px] font-bold text-mint">RWY 27</span>
                </div>
                <div className="mt-1 flex gap-3 text-[11px] text-[#9bafa6]">
                  <span>{t.d.toFixed(1)} NM</span><span>ETA {mmss(t.eta)}</span><span className="text-[#557467]">{t.gs} KT · {t.alt} FT</span>
                </div>
              </button>
            ))}
          </div>
        </Panel>
        <Panel title="WITH APPROACH" defaultOpen={false}>
          <div className="border-t border-[#15291f]">
            {app.map((t) => (
              <div key={t.callsign} className="flex items-center gap-3 border-t border-[#10201a] px-3.5 py-2 text-[11px] text-[#6d9582] first:border-t-0">
                <b className="text-[#9bafa6]">{t.callsign}</b><span>{t.type}</span>
                <span className="ml-auto">{Math.hypot(t.x - ARP.x, t.y - ARP.y).toFixed(0)} NM</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="absolute right-3 top-3 z-10 text-right text-[10px] tracking-[0.2em] text-[#557467]">
        <div className="text-sm font-bold text-[#c4d4cc]">20 NM</div>
        MUMBAI APPROACH
      </div>
      <div className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 text-[10px] tracking-[0.2em] text-[#3c5a4d]">
        <b className="text-[#6d9582]">RIGHT-CLICK</b> TO RETURN TO AIRPORT VIEW
      </div>
    </div>
  );
}