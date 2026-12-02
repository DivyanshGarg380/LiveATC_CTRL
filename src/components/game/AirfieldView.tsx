import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Flight } from "../../data/mock";
import { AF } from "../../data/airfield";
import { PLANE_PATH } from "../../lib/geo";

const Txt = ({ x, y, size, fill, children }: { x: number; y: number; size: number; fill: string; children: ReactNode }) => (
  <text x={x} y={y} fontSize={size} fill={fill} fontWeight={700} textAnchor="middle" dominantBaseline="central" stroke="#030706" strokeWidth={size / 4} paintOrder="stroke" style={{ pointerEvents: "none" }}>
    {children}
  </text>
);

export function Layers({ labels = true, gateLabels = false }: { labels?: boolean; gateLabels?: boolean }) {
  return (
    <>
      {AF.aprons.map((a, i) => <path key={i} d={a.d} fill="#0b1712" stroke="#1c3b2d" strokeWidth={4} />)}
      {AF.terminals.map((a, i) => <path key={i} d={a.d} fill="#17301f" stroke="#2a5a45" strokeWidth={3} />)}

      <g fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={labels ? 1 : 0.7}>
        {AF.taxiways.map((t, i) => <path key={i} d={t.d} stroke={t.lane ? "#24493b" : "#3c8b70"} strokeWidth={t.lane ? 10 : 23} />)}
        {AF.runways.map((r, i) => (
          <g key={i}>
            <path d={r.d} stroke="#2a3f37" strokeWidth={60} strokeLinecap="butt" />
            <path d={r.d} stroke="#6f8f82" strokeWidth={2} strokeDasharray="30 25" />
          </g>
        ))}
      </g>

      {AF.stands.map((s, i) => <circle key={i} cx={s.p[0]} cy={s.p[1]} r={6} fill="#3c8b70" />)}
      {AF.gates.map((g, i) => <rect key={i} x={g.p[0] - 6} y={g.p[1] - 6} width={12} height={12} fill="#4dcea5" />)}

      {AF.runwayEnds.map((r, i) => <Txt key={i} x={r.p[0]} y={r.p[1]} size={55} fill="#e5efeb">{r.label}</Txt>)}
      {labels && AF.labels.map((l, i) => <Txt key={i} x={l.p[0]} y={l.p[1]} size={34} fill="#a7f3d9">{l.ref}</Txt>)}
      {gateLabels && [...AF.gates, ...AF.stands].filter((g) => g.ref).map((g, i) => <Txt key={i} x={g.p[0]} y={g.p[1] - 14} size={11} fill="#c4d4cc">{g.ref}</Txt>)}
    </>
  );
}

export default function AirfieldView({ flights, selected, onSelect, taxiways }: {
  flights: Flight[]; selected: string; onSelect: (c: string) => void; taxiways: boolean;
}) {
  const b = AF.bounds;
  const [vb, setVb] = useState(b);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = svg.current!;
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
    return () => el.removeEventListener("wheel", onWheel);
  }, [b]);

  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const el = svg.current!;
    const u = Math.max(vb.w / el.clientWidth, vb.h / el.clientHeight);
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
        <rect x={-1e5} y={-1e5} width={2e5} height={2e5} fill="#030706" onPointerDown={(e) => (drag.current = { x: e.clientX, y: e.clientY })} style={{ pointerEvents: "all" }} />
        <g style={{ pointerEvents: "none" }}><Layers labels={taxiways} gateLabels={vb.w < 1800} /></g>

        {flights.map((f) => {
          const on = f.callsign === selected;
          return (
            <g key={f.callsign} className="cursor-pointer" onClick={() => onSelect(f.callsign)}>
              <circle cx={f.x} cy={f.y} r={45} fill="transparent" />
              {on && <circle cx={f.x} cy={f.y} r={40} fill="none" stroke="#50d3a8" strokeWidth={3} strokeDasharray="10 8" />}
              <g transform={`translate(${f.x} ${f.y}) rotate(${f.hdg}) scale(4.5)`}>
                <path d={PLANE_PATH} fill={on ? "#63e9ba" : "#f5c842"} />
              </g>
              <Txt x={f.x} y={f.y - 55} size={26} fill={on ? "#a7f3d9" : "#e5efeb"}>{f.callsign}</Txt>
            </g>
          );
        })}
      </svg>
      <button onClick={() => setVb(b)} className="absolute bottom-3 right-3 z-10 border border-[#315744] bg-[#07100d]/90 px-3 py-1.5 text-[0.625rem] font-bold tracking-[0.2em] text-[#9bafa6] hover:text-mint">
        RECENTER
      </button>
    </>
  );
}