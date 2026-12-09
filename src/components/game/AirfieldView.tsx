import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Flight } from "../../data/mock";
import { AF } from "../../data/airfield";
import AircraftGlyph from "../AircraftGlyph";
import { groundRadius } from "../../lib/aircraft";

const RW_W: Record<string, number> = { "09/27": 60, "14/32": 45 };

type Box = { x: number; y: number; w: number; h: number };

const hit = (a: Box, b: Box) =>
  a.x < b.x + b.w &&
  b.x < a.x + a.w &&
  a.y < b.y + b.h &&
  b.y < a.y + a.h;

const Txt = ({ x, y, size, fill, bold = true, children }: { x: number; y: number; size: number; fill: string; bold?: boolean; children: ReactNode }) => (
  <text x={x} y={y} fontSize={size} fill={fill} fontWeight={bold ? 700 : 500} textAnchor="middle" dominantBaseline="central"
    stroke="#050b09" strokeWidth={size / 4} paintOrder="stroke" style={{ pointerEvents: "none" }}>
    {children}
  </text>
);

/** u = metres per screen pixel, so text and symbols keep a constant on-screen size */

export function Layers({
  labels = true,
  u = 1,
  active = {},
  occupied,
  blocked = [],
}: {
  labels?: boolean;
  standLabels?: boolean;
  u?: number;
  active?: Record<string, string>;
  focus?: Set<string>;
  occupied?: Set<string>;
  blocked?: Box[];
}) {
  const busy = (ref: string) => !!ref && !!occupied?.has(ref);

  const ok = (x: number, y: number, n: number, s: number) =>
    !blocked.some(
      (b) =>
        Math.abs(x - (b.x + b.w / 2)) <
          (b.w + n * s * 0.6) / 2 &&
        Math.abs(y - (b.y + b.h / 2)) <
          (b.h + s) / 2
    );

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

      {AF.stands.filter((s) => !busy(s.ref)).map((s, i) => <circle key={"s" + i} cx={s.p[0]} cy={s.p[1]} r={Math.max(2.5, u * 1.6)} fill="#4a5c54" />)}
      {AF.gates.filter((g) => !busy(g.ref)).map((g, i) => <circle key={"g" + i} cx={g.p[0]} cy={g.p[1]} r={Math.max(2.5, u * 1.6)} fill="#6d9582" />)}
      {labels && AF.holds.map((h, i) => (
        <g key={"hs" + i} transform={`translate(${h.p[0]} ${h.p[1]}) rotate(${h.a})`} fill="none" stroke="#e8c13a" strokeWidth={Math.max(1, u * 0.9)}>
          <path d="M0 -10V10" /><path d={`M${u * 3} -10V10`} strokeDasharray={`${u * 2.5} ${u * 2}`} />
        </g>
      ))}
      {u < 1.3 && AF.stands.filter((s) => s.ref && !busy(s.ref) && ok(s.p[0], s.p[1] - 7 * u, 6 + s.ref.length, 7 * u)).map((s, i) => (
        <Txt key={"sl" + i} x={s.p[0]} y={s.p[1] - 7 * u} size={7 * u} fill="#8a9c94" bold={false}>{u < 1.2 ? `STAND ${s.ref}` : s.ref}</Txt>
      ))}
      {u < 1.9 && AF.gates.filter((g) => g.ref && !busy(g.ref) && ok(g.p[0], g.p[1] - 7 * u, 5 + g.ref.length, 7 * u)).map((g, i) => <Txt key={"gl" + i} x={g.p[0]} y={g.p[1] - 7 * u} size={7 * u} fill="#8fb3a3" bold={false}>{u < 1.2 ? `GATE ${g.ref}` : g.ref}</Txt>)}

      {labels && AF.runwayEnds.map((r, i) => {
        const h = ((parseInt(r.label) || 0) * 10 * Math.PI) / 180, off = 34 * u;
        const x = r.p[0] - Math.sin(h) * off, y = r.p[1] + Math.cos(h) * off;
        return (
          <g key={"re" + i}>
            <Txt x={x} y={y} size={14 * u} fill="#e5efeb">{r.label}</Txt>
            {active[r.label] && ok(x, y + 15 * u, 8, 10 * u) && <Txt x={x} y={y + 15 * u} size={10 * u} fill="#4dcea5" bold={false}>({active[r.label]})</Txt>}
          </g>
        );
      })}
      {labels && AF.labels.filter((l) => !AF.exits.some((e) => e.ref === l.ref && Math.hypot(e.p[0] - l.p[0], e.p[1] - l.p[1]) < 120) && ok(l.p[0], l.p[1], l.ref.length, 9 * u)).map((l, i) => <Txt key={"l" + i} x={l.p[0]} y={l.p[1]} size={9 * u} fill="#cfdad4">{l.ref}</Txt>)}
      {labels && AF.exits.filter((e) => ok(e.p[0], e.p[1], e.ref.length, 9 * u)).map((e, i) => <Txt key={"x" + i} x={e.p[0]} y={e.p[1]} size={9 * u} fill="#cfdad4">{e.ref}</Txt>)}
    </>
  );
}

// pan limit: airfield bounds + 25% margin on every side
const WORLD = { x: AF.bounds.x - AF.bounds.w * 0.25, y: AF.bounds.y - AF.bounds.h * 0.25, w: AF.bounds.w * 1.5, h: AF.bounds.h * 1.5 };

/** keep the *visible* area (preserveAspectRatio "meet" makes it larger than vb) inside WORLD */
function clampVb(v: { x: number; y: number; w: number; h: number }, p: { w: number; h: number }) {
  const u = Math.max(v.w / p.w, v.h / p.h), hw = (p.w * u) / 2, hh = (p.h * u) / 2;
  const fit = (c: number, half: number, lo: number, len: number) =>
    len <= half * 2 ? lo + len / 2 : Math.min(lo + len - half, Math.max(lo + half, c));
  const cx = fit(v.x + v.w / 2, hw, WORLD.x, WORLD.w), cy = fit(v.y + v.h / 2, hh, WORLD.y, WORLD.h);
  return { x: cx - v.w / 2, y: cy - v.h / 2, w: v.w, h: v.h };
}

export default function AirfieldView({ flights, selected, onSelect, taxiways, active }: {
  flights: Flight[]; selected: string; onSelect: (c: string) => void; taxiways: boolean; active?: Record<string, string>; occupied?: boolean;
}) {
  const b = AF.bounds;
  const home = { x: b.x - b.w * 0.1, y: b.y - b.h * 0.1, w: b.w * 1.2, h: b.h * 1.2 };
  const [vb, setVb] = useState(home);
  const [px, setPx] = useState({ w: 1200, h: 700 });
  const pxRef = useRef(px);
  pxRef.current = px;
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const u = Math.max(vb.w / px.w, vb.h / px.h);
  const parked = new Set(flights.filter((f) => f.status === "AT STAND" || f.status === "PUSHBACK").map((f) => f.parking));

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
        const w = Math.min(b.w * 1.6, Math.max(150, v.w * k)), s = w / v.w;
        return clampVb({ x: p.x - (p.x - v.x) * s, y: p.y - (p.y - v.y) * s, w, h: v.h * s }, pxRef.current);
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener("wheel", onWheel); };
  }, [b]);

  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dx = (e.clientX - drag.current.x) * u, dy = (e.clientY - drag.current.y) * u;
    drag.current = { x: e.clientX, y: e.clientY };
    setVb((v) => clampVb({ ...v, x: v.x - dx, y: v.y - dy }, px));
  };

  const { labs, blocked } = (() => {
    const W = 104 * u, H = 26 * u;
    const placed: (Box & { id?: string })[] = flights.map((f) => { const r = groundRadius(f.type, u); return { id: f.callsign, x: f.x - r, y: f.y - r, w: 2 * r, h: 2 * r }; });
    const labs: Record<string, { x: number; y: number; a: "start" | "end" | "middle" }> = {};
    const list = flights.filter((f) => f.callsign === selected || (f.status !== "AT STAND" && f.status !== "PUSHBACK"))
      .sort((a, b) => +(b.callsign === selected) - +(a.callsign === selected));
    for (const f of list) {
      const r = groundRadius(f.type, u) + 6 * u, d = r * 0.7;
      const c: [number, number, "start" | "end" | "middle"][] = [
        [r, -H / 2, "start"], [-r - W, -H / 2, "end"], [d, -d - H, "start"], [d, d, "start"],
        [-d - W, -d - H, "end"], [-d - W, d, "end"], [-W / 2, -r - H, "middle"], [-W / 2, r, "middle"]];
      let best = c[0], bestN = 1e9;
      for (const k of c) {
        const n = placed.filter((p) => p.id !== f.callsign && hit({ x: f.x + k[0], y: f.y + k[1], w: W, h: H }, p)).length;
        if (n < bestN) { best = k; bestN = n; if (!n) break; }
      }
      const b = { x: f.x + best[0], y: f.y + best[1], w: W, h: H };
      placed.push(b);
      labs[f.callsign] = { x: best[2] === "start" ? b.x : best[2] === "end" ? b.x + W : b.x + W / 2, y: b.y, a: best[2] };
    }
    return { labs, blocked: placed as Box[] };
  })();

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
            focus={new Set(flights.filter((f) => f.callsign === selected).map((f) => f.parking))} occupied={parked} blocked={blocked} />
        </g>

        {flights.map((f) => {
          const on = f.callsign === selected;
          const idle = f.status === "AT STAND" || f.status === "PUSHBACK"; // parked: dim, no label
          const r = groundRadius(f.type, u);
          const sh = Math.min(f.alt / 150, 14) * u;
          const col = idle ? "#8a7d45" : on ? "#ffe07a" : "#f5c842";
          return (
            <g key={f.callsign} className="cursor-pointer" onClick={() => onSelect(f.callsign)}>
              <circle cx={f.x} cy={f.y} r={Math.max(r + 4 * u, 14 * u)} fill="transparent" />
              {on && <circle cx={f.x} cy={f.y} r={r + 6 * u} fill="none" stroke="#50d3a8" strokeWidth={u * 1.2} strokeDasharray={`${u * 4} ${u * 3}`} />}
              {f.alt > 200 && (
                <g transform={`translate(${f.x + sh} ${f.y + sh * 1.2})`}>
                  <AircraftGlyph type={f.type} heading={f.hdg} unitsPerPixel={u} fill="#000" opacity={0.4} realSize />
                </g>
              )}
              <g transform={`translate(${f.x} ${f.y})`}>
                <AircraftGlyph type={f.type} heading={f.hdg} unitsPerPixel={u} fill={col} realSize />
              </g>
              {labs[f.callsign] && (() => { const L = labs[f.callsign]; return (<>
                <text x={L.x} y={L.y + 2 * u} textAnchor={L.a} dominantBaseline="hanging" fontSize={11 * u} stroke="#050b09" strokeWidth={u * 2.5} paintOrder="stroke" style={{ pointerEvents: "none" }}>
                  <tspan fill={col} fontWeight={700}>{f.callsign}</tspan><tspan fill="#cfdad4" dx={6 * u}>{f.type}</tspan>
                </text>
                <text x={L.x} y={L.y + 15 * u} textAnchor={L.a} dominantBaseline="hanging" fontSize={10 * u} fontWeight={700} fill="#4dcea5" stroke="#050b09" strokeWidth={u * 2.5} paintOrder="stroke" style={{ pointerEvents: "none" }}>
                  {Math.round(f.gs)} KTS · {f.alt} FT
                </text>
              </>); })()}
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