import { useEffect, useRef, useState } from "react";
import type { Flight } from "../../data/mock";
import { ARP, FIXES, type Target } from "../../data/radar";
import { mToNM } from "../../sim/geo";

const RANGE = 20; // NM from the airport to the top/bottom edge of the scope
const RAD = Math.PI / 180;
const dir = (h: number): [number, number] => [Math.sin(h * RAD), Math.cos(h * RAD)]; // east, north
const fl = (ft: number) => String(Math.round(ft / 100)).padStart(3, "0");
const pad3 = (n: number) => String(Math.round(n)).padStart(3, "0");

// published arrival legs between real VABB fixes (order = direction of flight, towards BBB)
const LEGS: [string, string][] = [
  ["EMRAK", "XOPAL"], ["XOPAL", "ANOLI"], ["ANOLI", "BBB"], ["IGBAN", "ALBAP"], ["ALBAP", "ANOLI"],
  ["POKON", "RAXET"], ["RAXET", "BBB"], ["KETOR", "VEVAK"], ["VEVAK", "SABKA"], ["SABKA", "BBB"],
  ["MOLGO", "DOGAP"], ["DOGAP", "ONAGI"], ["ONAGI", "BBB"], ["PUN", "DOGAP"],
];

const LIM = { x: 70, y: 50 }; // NM around the airport the scope may show

type View = { range: number; x: number; y: number };
/** keep the visible window inside +-LIM NM of the airport */
function clampView(v: View, sz: { w: number; h: number }): View {
  const k = Math.min(sz.w, sz.h) / 2 / v.range, hw = sz.w / 2 / k, hh = sz.h / 2 / k;
  const fit = (c: number, half: number, lim: number) => (half >= lim ? 0 : Math.min(lim - half, Math.max(half - lim, c)));
  const cx = fit(-v.x / k, hw, LIM.x), cy = fit(v.y / k, hh, LIM.y); // screen-centre offset from ARP, NM
  return { range: v.range, x: -cx * k, y: cy * k };
}

const BW = 88, BH = 42;
const SLOTS: [number, number][] = [[14, -46], [14, 8], [-102, -46], [-102, 8], [14, -80], [14, 42], [-102, -80], [-102, 42]];
type Box = { x: number; y: number; w: number; h: number };
const hit = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

type T = Target & { tower: boolean; ours: boolean };

export default function RadarView({ flights, selected, onSelect }: { flights: (Flight & { ours?: boolean })[]; selected: string; onSelect: (c: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [sz, setSz] = useState({ w: 1200, h: 700 });
  const [view, setView] = useState<View>({ range: RANGE, x: 0, y: 0 }); // range = NM top-to-centre, x/y = pan in px
  const drag = useRef({ down: false, moved: false, sx: 0, sy: 0 });

  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => setSz({ w: el.clientWidth || 1, h: el.clientHeight || 1 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const onWheel = (e: React.WheelEvent) => {
    const r = box.current!.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    setView((v) => {
      const range = Math.min(40, Math.max(2, v.range * Math.exp(e.deltaY * 0.0015)));
      const f = v.range / range;
      const c0 = sz.w / 2 + v.x, c1 = sz.h / 2 + v.y;
      return clampView({ range, x: mx - (mx - c0) * f - sz.w / 2, y: my - (my - c1) * f - sz.h / 2 }, sz);
    });
  };
  const onDown = (e: React.PointerEvent) => { drag.current = { down: true, moved: false, sx: e.clientX, sy: e.clientY }; };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d.down) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 4) return; // small movement = click (select target), not a drag
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.sx = e.clientX; d.sy = e.clientY;
    setView((v) => clampView({ ...v, x: v.x + dx, y: v.y + dy }, sz));
  };
  const onUp = () => { drag.current.down = false; };

  const k = Math.min(sz.w, sz.h) / 2 / view.range, cx = sz.w / 2 + view.x, cy = sz.h / 2 + view.y;
  const P = (x: number, y: number): [number, number] => [cx + (x - ARP.x) * k, cy - (y - ARP.y) * k];
  const vis = (x: number, y: number) => { const [px, py] = P(x, y); return px > -20 && px < sz.w + 20 && py > -20 && py < sz.h + 20; };
  const [ax, ay] = P(ARP.x, ARP.y);
  const fix = (n: string) => FIXES.find((f) => f.n === n)!;
  const onLeg = new Set(LEGS.flat());

  // every airborne aircraft from the sim (tower-view metres → radar NM)
  const targets: T[] = flights.filter((f) => f.alt > 120).map((f) => {
    const n = mToNM(f.x, f.y);
    return { callsign: f.callsign, type: f.type, x: n.x, y: n.y, hdg: f.hdg, gs: f.gs, alt: f.alt, tower: f.alt < 3000, ours: f.ours !== false };
  });

  /* ---------- data block declutter: selected first, then first free slot ---------- */
  const items = targets
    .filter((t) => vis(t.x, t.y))
    .map((t) => { const [x, y] = P(t.x, t.y); return { t, x, y }; })
    .sort((a, b) => Number(b.t.callsign === selected) - Number(a.t.callsign === selected));
  const taken: Box[] = [];
  const laid = items.map((it) => {
    const mk = (o: [number, number]): Box => ({ x: it.x + o[0], y: it.y + o[1], w: BW, h: BH });
    const free = (o: [number, number]) =>
      !taken.some((q) => hit(mk(o), q)) &&
      !items.some((j) => j !== it && hit(mk(o), { x: j.x - 8, y: j.y - 8, w: 16, h: 16 }));
    const o = SLOTS.find(free) ?? SLOTS[0];
    const b = mk(o);
    taken.push(b);
    return { ...it, o, b };
  });

  /* ---------- runway axis: dashed extended centreline + NM ticks ---------- */
  const axis = (hdg: number, nm: number, key: string, labels: boolean) => {
    const [ux, uy] = dir(hdg), px = uy, py = ux; // screen-space perpendicular
    return (
      <g key={key}>
        <line x1={ax - ux * nm * k} y1={ay + uy * nm * k} x2={ax + ux * nm * k} y2={ay - uy * nm * k} stroke="#2a3d35" strokeDasharray="3 5" />
        {Array.from({ length: nm * 2 + 1 }, (_, i) => i - nm).filter((d) => d !== 0).map((d) => {
          const x = ax + ux * d * k, y = ay - uy * d * k, major = Math.abs(d) % 5 === 0, h = major ? 6 : 3;
          return (
            <g key={d}>
              <line x1={x - px * h} y1={y - py * h} x2={x + px * h} y2={y + py * h} stroke="#6d8379" strokeOpacity={major ? 0.55 : 0.25} />
              {labels && major && (
                <text x={x + px * 14} y={y + py * 14 + 3} fontSize={9} textAnchor="middle" fill="#3c5a4d">{Math.abs(d)}</text>
              )}
            </g>
          );
        })}
      </g>
    );
  };

  const runway = (hdg: number, nm: number, key: string) => {
    const [dx, dy] = dir(hdg);
    return <line key={key} x1={ax - dx * nm * k} y1={ay + dy * nm * k} x2={ax + dx * nm * k} y2={ay - dy * nm * k} stroke="#e5efeb" strokeWidth={2.5} />;
  };

  return (
    <div
      ref={box}
      className="absolute inset-0 top-7 cursor-grab touch-none select-none bg-[#050a08] active:cursor-grabbing"
      style={{ backgroundImage: "radial-gradient(ellipse at 50% 50%, rgba(21,60,44,0.28), transparent 65%)" }}
      onWheel={onWheel} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      onDoubleClick={() => setView({ range: RANGE, x: 0, y: 0 })}
    >
      <svg width={sz.w} height={sz.h} className="absolute inset-0">
        {/* extended centrelines: 09/27 and 14/32 */}
        {axis(136, 20, "ax2", false)}
        {axis(91, 60, "ax1", true)}

        {/* procedure legs: direction chevron + track / distance */}
        {LEGS.map(([a, b]) => {
          const A = fix(a), B = fix(b);
          const [x1, y1] = P(A.x, A.y), [x2, y2] = P(B.x, B.y);
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, len = Math.hypot(x2 - x1, y2 - y1);
          const ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
          const dx = B.x - A.x, dy = B.y - A.y;
          const trk = (Math.atan2(dx, dy) / RAD + 360) % 360, nm = Math.hypot(dx, dy);
          const flip = ang > 90 || ang < -90; // keep text upright
          return (
            <g key={a + b}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#2f443b" />
              {len > 40 && <path d="M-3 -3.5L2 0L-3 3.5" fill="none" stroke="#4a665b" transform={`translate(${mx} ${my}) rotate(${ang})`} />}
              {len > 110 && (
                <text transform={`translate(${mx} ${my}) rotate(${flip ? ang + 180 : ang})`} y={-7} fontSize={8.5} textAnchor="middle" fill="#3a554a" letterSpacing={0.5}>
                  {pad3(trk)}° · {nm.toFixed(1)} NM
                </text>
              )}
            </g>
          );
        })}

        {/* runways + ARP */}
        {runway(91, 0.93, "r1")}{runway(136, 0.78, "r2")}
        <path d={`M${ax - 11} ${ay}h22M${ax} ${ay - 11}v22`} stroke="#e5efeb" strokeWidth={1.5} />

        {/* fixes */}
        {FIXES.filter((f) => vis(f.x, f.y)).map((f) => {
          const [x, y] = P(f.x, f.y), used = onLeg.has(f.n);
          const col = used ? "#5b8a77" : "#3f5a4f";
          return (
            <g key={f.n} fill="none" stroke={col}>
              {f.k === "vor" ? (
                <>
                  <rect x={x - 5} y={y - 5} width={10} height={10} transform={`rotate(45 ${x} ${y})`} />
                  <circle cx={x} cy={y} r={1.4} fill={col} stroke="none" />
                </>
              ) : (
                <path d={`M${x} ${y - 5}L${x + 4.5} ${y + 3.5}L${x - 4.5} ${y + 3.5}Z`} fill={used ? "#0f1f19" : "none"} />
              )}
              <text x={x + 9} y={y - 6} fontSize={10} letterSpacing={0.6} fill={used ? "#6d9582" : "#4a665b"} stroke="#050a08" strokeWidth={3} paintOrder="stroke">{f.n}</text>
            </g>
          );
        })}

        {/* targets */}
        {laid.map(({ t, x, y, o, b }) => {
          const on = t.callsign === selected;
          const col = !t.ours ? "#6f8794" : on ? "#ffe07a" : t.tower ? "#ffffff" : "#9fd8ea"; // handed off: dim, not ours any more
          const [dx, dy] = dir(t.hdg);
          const step = t.gs / 300; // NM covered in 12 s
          const vec = t.gs / 60; // 1-minute predicted track, NM
          const right = o[0] > 0;
          const lx = right ? b.x : b.x + BW, ly = Math.min(Math.max(y, b.y + 8), b.y + BH - 8);
          const tx = right ? b.x + 3 : b.x + BW - 3, anchor = right ? "start" : "end";
          const txt = { stroke: "#050a08", strokeWidth: 3, paintOrder: "stroke", textAnchor: anchor } as const;
          return (
            <g key={t.callsign} className={t.ours ? "cursor-pointer" : "pointer-events-none"} opacity={t.ours ? 1 : 0.7} onClick={() => t.ours && onSelect(t.callsign)}>
              <circle cx={x} cy={y} r={16} fill="transparent" />

              {[1, 2, 3, 4, 5].map((i) => {
                const [hx, hy] = P(t.x - dx * step * i, t.y - dy * step * i);
                return <circle key={i} cx={hx} cy={hy} r={1.8 - i * 0.15} fill={col} fillOpacity={0.55 - i * 0.09} />;
              })}
              <line x1={x} y1={y} x2={x + dx * vec * k} y2={y - dy * vec * k} stroke={col} strokeOpacity={0.55} />

              <line x1={x} y1={y} x2={lx} y2={ly} stroke={col} strokeOpacity={0.35} />
              {on && t.ours && <rect x={x - 9} y={y - 9} width={18} height={18} fill="none" stroke={col} strokeOpacity={0.8} />}
              <rect x={x - 3} y={y - 3} width={6} height={6} fill={col} />

              <text x={tx} y={b.y + 12} fontSize={12.5} fontWeight={700} fill={col} {...txt}>{t.callsign}</text>
              <text x={tx} y={b.y + 26} fontSize={11} fill={on ? "#ffe07a" : "#a8c7d6"} {...txt}>{fl(t.alt)}  {Math.round(t.gs)}</text>
              <text x={tx} y={b.y + 39} fontSize={9.5} letterSpacing={0.8} fill="#5f7d72" {...txt}>{t.ours ? t.type : "DEP"}</text>
            </g>
          );
        })}
      </svg>

      <div className="pointer-events-none absolute left-3 top-3 text-[8px] leading-tight tracking-[0.18em] text-[#2f4a3f]">
        RNG <b className="font-semibold text-[#4f7a69]">{Math.round(view.range)} NM</b>
      </div>

      <div className="pointer-events-none absolute bottom-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap text-[8px] tracking-[0.18em] text-[#1e8f62]">
        SCROLL ZOOM · DRAG PAN · DBL-CLICK RESET · R-CLICK EXIT
      </div>
    </div>
  );
}