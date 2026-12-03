import { useEffect, useRef, useState } from "react";
import type { Flight } from "../../data/mock";
import { ARP, EXTRA_TARGETS, FIXES, type Target } from "../../data/radar";

const RANGES = [20, 40, 60];
const fl = (ft: number) => (ft < 4000 ? String(ft) : "FL" + String(Math.round(ft / 100)).padStart(3, "0"));
const dir = (h: number): [number, number] => [Math.sin((h * Math.PI) / 180), Math.cos((h * Math.PI) / 180)]; // east, north

export default function RadarView({ flights, selected, onSelect }: { flights: Flight[]; selected: string; onSelect: (c: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [sz, setSz] = useState({ w: 1200, h: 700 });
  const [range, setRange] = useState(40);
  const [showFixes, setShowFixes] = useState(true);

  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSz({ w: el.clientWidth || 1, h: el.clientHeight || 1 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const R = Math.min(sz.w, sz.h) / 2 - 26, k = R / range, cx = sz.w / 2, cy = sz.h / 2;
  const P = (x: number, y: number): [number, number] => [cx + x * k, cy - y * k];
  const inside = (x: number, y: number) => Math.hypot(x, y) <= range * 1.02;

  const targets: Target[] = [
    ...flights.filter((f) => f.status === "FINAL").map((f) => ({ callsign: f.callsign, type: f.type, x: ARP.x + (f.alt - 39) / 318, y: ARP.y, hdg: 271, gs: f.gs, alt: f.alt })),
    ...EXTRA_TARGETS,
  ];
  const step = range / 4;
  const [ax, ay] = P(ARP.x, ARP.y);

  const runway = (hdg: number, nm: number, key: string) => {
    const [dx, dy] = dir(hdg);
    return <line key={key} x1={ax - dx * nm * k} y1={ay + dy * nm * k} x2={ax + dx * nm * k} y2={ay - dy * nm * k} stroke="#cdd9d3" strokeWidth={2} />;
  };
  const [ox, oy] = dir(91); // ILS 27 extended centreline runs out to the east

  return (
    <div ref={box} className="absolute inset-0 top-7 bg-[#020504]">
      <svg width={sz.w} height={sz.h} className="absolute inset-0">
        {[1, 2, 3, 4].map((i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r={i * step * k} fill="none" stroke="#10251c" />
            <text x={cx + 4} y={cy - i * step * k - 3} fontSize={9} fill="#3c5a4d">{Math.round(i * step)}</text>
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

        {/* ILS 27 */}
        <line x1={ax} y1={ay} x2={ax + ox * 15 * k} y2={ay - oy * 15 * k} stroke="#3c8b70" strokeDasharray="6 4" />
        {Array.from({ length: 15 }, (_, i) => {
          const px = ax + ox * (i + 1) * k, py = ay - oy * (i + 1) * k;
          return <line key={i} x1={px} y1={py - 3} x2={px} y2={py + 3} stroke="#3c8b70" />;
        })}
        <text x={ax + ox * 11 * k} y={ay - 10} fontSize={9} fill="#3c8b70" textAnchor="middle">ISCZ 110.3 · 271°</text>
        {runway(91, 0.93, "r1")}{runway(136, 0.78, "r2")}

        {showFixes && FIXES.filter((f) => inside(f.x, f.y)).map((f) => {
          const [x, y] = P(f.x, f.y);
          return (
            <g key={f.n} fill="none" stroke="#4a6f60">
              {f.k === "hold" ? <><circle cx={x} cy={y} r={5} /><circle cx={x} cy={y} r={1.5} fill="#4a6f60" /></>
                : f.k === "vor" ? <><rect x={x - 4} y={y - 4} width={8} height={8} transform={`rotate(45 ${x} ${y})`} /></>
                : <path d={`M${x} ${y - 5}L${x + 4.5} ${y + 3.5}L${x - 4.5} ${y + 3.5}Z`} />}
              <text x={x + 8} y={y + 3} fontSize={9} fill="#557467" stroke="none">{f.n}</text>
            </g>
          );
        })}

        {targets.filter((t) => inside(t.x, t.y)).map((t) => {
          const on = t.callsign === selected, col = on ? "#ffe07a" : "#4dcea5";
          const [x, y] = P(t.x, t.y), [dx, dy] = dir(t.hdg), l = (t.gs / 60) * k;
          return (
            <g key={t.callsign} className="cursor-pointer" onClick={() => onSelect(t.callsign)}>
              <circle cx={x} cy={y} r={12} fill="transparent" />
              <line x1={x} y1={y} x2={x + dx * l} y2={y - dy * l} stroke={col} strokeOpacity={0.6} />
              <rect x={x - 3.5} y={y - 3.5} width={7} height={7} fill="none" stroke={col} strokeWidth={1.5} />
              <line x1={x + 4} y1={y - 4} x2={x + 16} y2={y - 16} stroke={col} strokeOpacity={0.5} />
              <text x={x + 19} y={y - 17} fontSize={10} fontWeight={700} fill={col}>{t.callsign}</text>
              <text x={x + 19} y={y - 6} fontSize={9} fill="#9bafa6">{t.type} {fl(t.alt)}</text>
              <text x={x + 19} y={y + 4} fontSize={9} fill="#6d9582">{t.gs} KT</text>
            </g>
          );
        })}
      </svg>

      <div className="absolute left-3 top-3 z-10 flex items-center gap-1 text-[10px] font-bold tracking-[0.18em]">
        <span className="mr-2 text-[#557467]">RANGE</span>
        {RANGES.map((r) => (
          <button key={r} onClick={() => setRange(r)} className={`px-2 py-1 ${range === r ? "bg-mint text-[#03110c]" : "border border-[#1c3b2d] text-[#9bafa6] hover:text-mint"}`}>{r} NM</button>
        ))}
        <button onClick={() => setShowFixes(!showFixes)} className={`ml-2 px-2 py-1 ${showFixes ? "bg-[#10251c] text-mint" : "border border-[#1c3b2d] text-[#9bafa6]"}`}>FIXES</button>
      </div>
    </div>
  );
}