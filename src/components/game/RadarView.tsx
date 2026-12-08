import { useEffect, useRef, useState } from "react";
import type { Flight } from "../../data/mock";
import { ARP, EXTRA_TARGETS, FIXES, type Target } from "../../data/radar";

const RANGE = 20; // NM from the airport to the top/bottom edge of the scope
const dir = (h: number): [number, number] => [Math.sin((h * Math.PI) / 180), Math.cos((h * Math.PI) / 180)]; // east, north
const fl = (ft: number) => String(Math.round(ft / 100)).padStart(3, "0");

// published arrival / departure legs between real VABB fixes
const LEGS: [string, string][] = [
  ["EMRAK", "XOPAL"], ["XOPAL", "ANOLI"], ["ANOLI", "BBB"], ["IGBAN", "ALBAP"], ["ALBAP", "ANOLI"],
  ["POKON", "RAXET"], ["RAXET", "BBB"], ["KETOR", "VEVAK"], ["VEVAK", "SABKA"], ["SABKA", "BBB"],
  ["MOLGO", "DOGAP"], ["DOGAP", "ONAGI"], ["ONAGI", "BBB"], ["PUN", "DOGAP"],
];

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

  const k = Math.min(sz.w, sz.h) / 2 / RANGE, cx = sz.w / 2, cy = sz.h / 2;
  const P = (x: number, y: number): [number, number] => [cx + (x - ARP.x) * k, cy - (y - ARP.y) * k];
  const vis = (x: number, y: number) => { const [px, py] = P(x, y); return px > -20 && px < sz.w + 20 && py > -20 && py < sz.h + 20; };
  const [ax, ay] = P(ARP.x, ARP.y);
  const [ox, oy] = dir(91);

  const tower: T[] = flights.filter((f) => f.status === "FINAL").map((f) => ({
    callsign: f.callsign, type: f.type, x: ARP.x + Math.max(0, (f.alt - 39) / 318), y: ARP.y, hdg: 271, gs: f.gs, alt: f.alt, tower: true,
  }));
  const targets: T[] = [...EXTRA_TARGETS.map((t) => ({ ...t, tower: false })), ...tower];
  const fix = (n: string) => FIXES.find((f) => f.n === n)!;

  const runway = (hdg: number, nm: number, key: string) => {
    const [dx, dy] = dir(hdg);
    return <line key={key} x1={ax - dx * nm * k} y1={ay + dy * nm * k} x2={ax + dx * nm * k} y2={ay - dy * nm * k} stroke="#e5efeb" strokeWidth={2.5} />;
  };

  const plus: [number, number][] = [];
  for (let gx = -60; gx <= 60; gx += 4) for (let gy = -40; gy <= 40; gy += 4) plus.push(P(ARP.x + gx + ((gy / 4) % 2 ? 2 : 0), ARP.y + gy));

  return (
    <div ref={box} className="absolute inset-0 top-7 bg-[#050a08]">
      <svg width={sz.w} height={sz.h} className="absolute inset-0">
        {plus.map(([x, y], i) => (x > 0 && x < sz.w && y > 0 && y < sz.h) && (
          <path key={i} d={`M${x - 2} ${y}h4M${x} ${y - 2}v4`} stroke="#1f2f29" />
        ))}

        {LEGS.map(([a, b]) => {
          const A = fix(a), B = fix(b);
          const [x1, y1] = P(A.x, A.y), [x2, y2] = P(B.x, B.y);
          return <line key={a + b} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#2a3a34" />;
        })}

        {/* Symmetric runway-axis distance ticks */}
        <line
          x1={ax - ox * RANGE * k}
          y1={ay + oy * RANGE * k}
          x2={ax + ox * RANGE * k}
          y2={ay - oy * RANGE * k}
          stroke="#26362f"
        />

        {Array.from({ length: RANGE * 2 }, (_, i) => {
          const d = i - RANGE + 1;

          if (d === 0) return null;

          const x = ax + ox * d * k;
          const y = ay - oy * d * k;

          const major = Math.abs(d) % 5 === 0;
          const h = major ? 7 : 4;

          return (
            <line
              key={d}
              x1={x}
              y1={y - h}
              x2={x}
              y2={y + h}
              stroke="#6d8379"
              strokeOpacity={major ? 0.5 : 0.25}
              strokeWidth={1}
            />
          );
        })}

        {runway(91, 0.93, "r1")}{runway(136, 0.78, "r2")}
        <path d={`M${ax - 11} ${ay}h22M${ax} ${ay - 11}v22`} stroke="#e5efeb" strokeWidth={1.5} />

        {FIXES.filter((f) => vis(f.x, f.y)).map((f) => {
          const [x, y] = P(f.x, f.y);
          return (
            <g key={f.n} fill="none" stroke="#3f5a4f">
              {f.k === "vor" ? <rect x={x - 4} y={y - 4} width={8} height={8} transform={`rotate(45 ${x} ${y})`} />
                : <path d={`M${x} ${y - 5}L${x + 4.5} ${y + 3.5}L${x - 4.5} ${y + 3.5}Z`} />}
              <text x={x + 7} y={y - 5} fontSize={10} fill="#4a665b" stroke="none">{f.n}</text>
            </g>
          );
        })}

        
        {targets.filter((t) => vis(t.x, t.y)).map((t) => {
          const on = t.callsign === selected;
          const [x, y] = P(t.x, t.y), [dx, dy] = dir(t.hdg), l = t.gs / 12;
          const col = on ? "#ffe07a" : "#ffffff";

          // Move labels upward for aircraft near the airport axis
          const onAxis = Math.abs(t.y - ARP.y) < 1.2 && t.x > ARP.x - 8;
          const dyL = onAxis ? -18 : 0;

          return (
            <g key={t.callsign} className="cursor-pointer" onClick={() => onSelect(t.callsign)}>
              <circle cx={x} cy={y} r={14} fill="transparent" />

              <line
                x1={x}
                y1={y}
                x2={x - dx * l}
                y2={y + dy * l}
                stroke={col}
                strokeOpacity={0.9}
              />

              <rect
                x={x - 3}
                y={y - 3}
                width={6}
                height={6}
                fill={col}
              />

              <text
                x={x + 9}
                y={y - 2 + dyL}
                fontSize={12}
                fontWeight={600}
                fill={col}
                stroke="#050a08"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {t.callsign}
              </text>

              <text
                x={x + 9}
                y={y + 11 + dyL}
                fontSize={11}
                fill={on ? "#ffe07a" : "#7f9bb3"}
                stroke="#050a08"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {Math.round(t.gs)} {fl(t.alt)}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 text-[10px] tracking-[0.2em] text-[#3c5a4d]">
        <b className="text-[#6d9582]">RIGHT-CLICK</b> TO RETURN TO AIRPORT VIEW
      </div>
    </div>
  );
}