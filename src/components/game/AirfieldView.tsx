import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Flight } from "../../data/mock";
import { AF } from "../../data/airfield";
import { PLANE_TOP } from "../../lib/geo";

const RW_W: Record<string, number> = { "09/27": 60, "14/32": 45 };

const Txt = ({ x, y, size, fill, bold = true, children }: { x: number; y: number; size: number; fill: string; bold?: boolean; children: ReactNode }) => (
  <text x={x} y={y} fontSize={size} fill={fill} fontWeight={bold ? 700 : 500} textAnchor="middle" dominantBaseline="central"
    stroke="#050b09" strokeWidth={size / 4} paintOrder="stroke" style={{ pointerEvents: "none" }}>
    {children}
  </text>
);

/** u = metres per screen pixel, so text and symbols keep a constant on-screen size */
export function Layers({ labels = true, u = 1, active = {} }: {
  labels?: boolean; standLabels?: boolean; u?: number; active?: Record<string, string>; focus?: Set<string>;
}) {
  return (
    <>
      {AF.aprons.map((a, i) => <path key={"a" + i} d={a.d} fill="#121a17" stroke="#1b2723" strokeWidth={2} />)}

      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {AF.taxiways.map((t, i) => <path key={"t" + i} d={t.d} stroke={t.lane ? "#161f1c" : "#1b2521"} strokeWidth={t.lane ? 10 : 22} />)}
        {labels && AF.taxiways.map((t, i) => <path key={"c" + i} d={t.d} stroke="#2a3832" strokeWidth={Math.max(1, u * 0.7)} />)}
        {/* green taxiway centreline lights */}
        {labels && u < 3.5 && AF.taxiways.map((t, i) => <path key={"cl" + i} d={t.d} stroke="#2f9e63" strokeOpacity={0.75} strokeWidth={u * 2.2} strokeDasharray={`0 ${u * 11}`} />)}
      </g>

      {AF.terminals.map((a, i) => <path key={"m" + i} d={a.d} fill="#0b110f" stroke="#26352f" strokeWidth={2} />)}

      {AF.runways.map((r, i) => {
        const [a, b] = r.pts, w = RW_W[r.ref] ?? 45;
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        const nx = -dy / L, ny = dx / L, o = w / 2 + 2;
        const side = (s: number) => `M${a[0] + nx * o * s} ${a[1] + ny * o * s}L${b[0] + nx * o * s} ${b[1] + ny * o * s}`;
        const bar = (p: [number, number]) => `M${p[0] + nx * w / 2} ${p[1] + ny * w / 2}L${p[0] - nx * w / 2} ${p[1] - ny * w / 2}`;
        return (
          <g key={"r" + i} fill="none">
            <path d={r.d} stroke="#26302c" strokeWidth={w} strokeLinecap="butt" />
            <path d={r.d} stroke="#cdd9d3" strokeWidth={Math.max(1.5, u * 1.2)} strokeDasharray={`${u * 14} ${u * 10}`} opacity={0.8} />
            {/* edge lights + threshold bars */}
            <path d={side(1)} stroke="#e8eee9" strokeOpacity={0.6} strokeWidth={u * 2.6} strokeLinecap="round" strokeDasharray={`0 ${u * 13}`} />
            <path d={side(-1)} stroke="#e8eee9" strokeOpacity={0.6} strokeWidth={u * 2.6} strokeLinecap="round" strokeDasharray={`0 ${u * 13}`} />
            <path d={bar(a)} stroke="#2fbf71" strokeWidth={u * 2} opacity={0.85} />
            <path d={bar(b)} stroke="#2fbf71" strokeWidth={u * 2} opacity={0.85} />
          </g>
        );
      })}

      {AF.stands.map((s, i) => <circle key={"s" + i} cx={s.p[0]} cy={s.p[1]} r={Math.max(2.5, u * 1.6)} fill="#4a5c54" />)}
      {AF.gates.map((g, i) => <circle key={"g" + i} cx={g.p[0]} cy={g.p[1]} r={Math.max(2.5, u * 1.6)} fill="#6d9582" />)}
      {labels && AF.holds.map((h, i) => (
        <g key={"hs" + i} transform={`translate(${h.p[0]} ${h.p[1]}) rotate(${h.a})`} fill="none" stroke="#e8c13a" strokeWidth={Math.max(1, u * 0.9)}>
          <path d="M0 -10V10" /><path d={`M${u * 3} -10V10`} strokeDasharray={`${u * 2.5} ${u * 2}`} />
        </g>
      ))}
      {u < 1.3 && AF.stands.filter((s) => s.ref).map((s, i) => (
        <Txt key={"sl" + i} x={s.p[0]} y={s.p[1] - 7 * u} size={7 * u} fill="#8a9c94" bold={false}>{u < 1.2 ? `STAND ${s.ref}` : s.ref}</Txt>
      ))}
      {u < 1.9 && AF.gates.filter((g) => g.ref).map((g, i) => <Txt key={"gl" + i} x={g.p[0]} y={g.p[1] - 7 * u} size={7 * u} fill="#8fb3a3" bold={false}>{u < 1.2 ? `GATE ${g.ref}` : g.ref}</Txt>)}

      {labels && AF.runwayEnds.map((r, i) => {
        const h = ((parseInt(r.label) || 0) * 10 * Math.PI) / 180, off = 34 * u;
        const x = r.p[0] - Math.sin(h) * off, y = r.p[1] + Math.cos(h) * off;
        return (
          <g key={"re" + i}>
            <Txt x={x} y={y} size={14 * u} fill="#e5efeb">{r.label}</Txt>
            {active[r.label] && <Txt x={x} y={y + 15 * u} size={10 * u} fill="#4dcea5" bold={false}>({active[r.label]})</Txt>}
          </g>
        );
      })}
      {labels && AF.labels.filter((l) => !AF.exits.some((e) => e.ref === l.ref && Math.hypot(e.p[0] - l.p[0], e.p[1] - l.p[1]) < 120)).map((l, i) => <Txt key={"l" + i} x={l.p[0]} y={l.p[1]} size={9 * u} fill="#cfdad4">{l.ref}</Txt>)}
      {labels && AF.exits.map((e, i) => <Txt key={"x" + i} x={e.p[0]} y={e.p[1]} size={9 * u} fill="#cfdad4">{e.ref}</Txt>)}
    </>
  );
}

export default function AirfieldView({ flights, selected, onSelect, taxiways, active }: {
  flights: Flight[]; selected: string; onSelect: (c: string) => void; taxiways: boolean; active?: Record<string, string>; occupied?: boolean;
}) {
  const b = AF.bounds;
  const home = { x: b.x - b.w * 0.1, y: b.y - b.h * 0.1, w: b.w * 1.2, h: b.h * 1.2 };
  const [vb, setVb] = useState(home);
  const [px, setPx] = useState({ w: 1200, h: 700 });
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const u = Math.max(vb.w / px.w, vb.h / px.h);

  useEffect(() => {
    const el = svg.current!;
    const ro = new ResizeObserver(() => setPx({ w: el.clientWidth || 1, h: el.clientHeight || 1 }));
    ro.observe(el);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const pt = el.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(el.getScreenCTM()!.inverse());
      const k = e.deltaY > 0 ? 1.15 : 1 / 1.15;
      setVb((v) => {
        const w = Math.min(b.w * 2, Math.max(150, v.w * k)), s = w / v.w;
        return { x: p.x - (p.x - v.x) * s, y: p.y - (p.y - v.y) * s, w, h: v.h * s };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener("wheel", onWheel); };
  }, [b]);

  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dx = (e.clientX - drag.current.x) * u, dy = (e.clientY - drag.current.y) * u;
    drag.current = { x: e.clientX, y: e.clientY };
    setVb((v) => ({ ...v, x: v.x - dx, y: v.y - dy }));
  };

  return (
    <>
      <svg
        ref={svg}
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
        onPointerMove={onMove}
        onPointerUp={() => (drag.current = null)}
        onPointerLeave={() => (drag.current = null)}
      >
        <rect x={-1e5} y={-1e5} width={2e5} height={2e5} fill="#030706" onPointerDown={(e) => (e.button === 0 ? (drag.current = { x: e.clientX, y: e.clientY }) : undefined)} />
        <g style={{ pointerEvents: "none" }}>
          <Layers labels={taxiways} standLabels={u < 1.2} u={u} active={active}
            focus={new Set(flights.filter((f) => f.callsign === selected).map((f) => f.parking))} />
        </g>

        {flights.map((f) => {
          const on = f.callsign === selected;
          return (
            <g key={f.callsign} className="cursor-pointer" onClick={() => onSelect(f.callsign)}>
              <circle cx={f.x} cy={f.y} r={14 * u} fill="transparent" />
              <circle cx={f.x} cy={f.y} r={9 * u} fill="rgba(245,200,66,0.10)" style={{ pointerEvents: "none" }} />
              {on && <circle cx={f.x} cy={f.y} r={13 * u} fill="none" stroke="#50d3a8" strokeWidth={u * 1.2} strokeDasharray={`${u * 4} ${u * 3}`} />}
              <g transform={`translate(${f.x} ${f.y}) rotate(${f.hdg}) scale(${u * 0.9})`}>
                <path d={PLANE_TOP} fill={on ? "#ffe07a" : "#f5c842"} />
              </g>
              <text x={f.x + 16 * u} y={f.y - 6 * u} fontSize={11 * u} stroke="#050b09" strokeWidth={u * 2.5} paintOrder="stroke" style={{ pointerEvents: "none" }}>
                <tspan fill={on ? "#ffe07a" : "#e5efeb"} fontWeight={700}>{f.callsign}</tspan>
                <tspan fill="#9bafa6" dx={6 * u}>{f.type}</tspan>
              </text>
              <text x={f.x + 16 * u} y={f.y + 7 * u} fontSize={10 * u} fill="#4dcea5" stroke="#050b09" strokeWidth={u * 2.5} paintOrder="stroke" style={{ pointerEvents: "none" }}>
                {on ? `${f.gs} KTS · ${f.alt} FT` : ""}
              </text>
            </g>
          );
        })}
      </svg>
      <button onClick={() => setVb(home)} className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 border border-[#1c3b2d] bg-[#050b09]/80 px-3 py-1 text-[0.625rem] font-bold tracking-[0.2em] text-[#6d9582] hover:text-mint">
        RECENTER
      </button>
    </>
  );
}