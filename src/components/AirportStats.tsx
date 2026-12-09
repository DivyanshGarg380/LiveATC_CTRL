import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { BOM_STATS as S, loadBomWeather, type Row, type Weather } from "../data/airportStats";

const COLORS = ["#4dcea5", "#3aa586", "#2b7d66", "#1f5a49", "#17463a", "#2a3a34"];
const SPEED = ["#1f5a49", "#2b7d66", "#3aa586", "#4dcea5", "#a7f3d8"];

function Collapse({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-[#1c3b2d] bg-[#07100d]/90 backdrop-blur">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-3 py-2 text-[9px] font-bold tracking-[0.25em] text-[#9bafa6] hover:text-mint"
      >
        {title}
        <ChevronDown size={13} className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <div className="px-3 pb-3 pt-1">{children}</div>
        </div>
      </div>
    </div>
  );
}

function Donut({ rows, total, label }: { rows: Row[]; total: number | string; label: string }) {
  const R = 21, C = 2 * Math.PI * R;
  const long = String(total).length > 3;
  let acc = 0;
  return (
    <svg viewBox="0 0 54 54" className="h-[58px] w-[58px] shrink-0">
      <g transform="rotate(-90 27 27)" fill="none" strokeWidth="5.5">
        {rows.map((r, i) => {
          const d = (r.pct / 100) * C;
          const el = <circle key={i} cx="27" cy="27" r={R} stroke={COLORS[i % COLORS.length]} strokeDasharray={`${Math.max(d - 1, 0)} ${C}`} strokeDashoffset={-acc} />;
          acc += d;
          return el;
        })}
      </g>
      <text x="27" y={long ? 27.5 : 28.5} textAnchor="middle" fontSize={long ? 8 : 11} fontWeight="700" fill="#e5efeb">{total}</text>
      <text x="27" y="35" textAnchor="middle" fontSize="4" letterSpacing="0.5" fill="#6d9582">{label}</text>
    </svg>
  );
}

const Legend = ({ rows }: { rows: Row[] }) => (
  <ul className="min-w-0 flex-1 space-y-1 text-[9px] tracking-wide">
    {rows.map((r, i) => (
      <li key={i} className="flex items-center gap-1.5 text-[#c4d4cc]">
        <i className="h-1.5 w-1.5 shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
        {r.code && <b className="text-mint">{r.code}</b>}
        <span className="truncate">{r.name}</span>
        <span className="ml-auto text-[#6d9582]">{r.pct}%</span>
      </li>
    ))}
  </ul>
);

const Block = ({ rows, total, label }: { rows: Row[]; total: number | string; label: string }) => (
  <div className="flex items-center gap-3"><Donut rows={rows} total={total} label={label} /><Legend rows={rows} /></div>
);

export function TrafficPanel() {
  return (
    <Collapse title="TRAFFIC">
      <div className="grid gap-4">
        <Block rows={S.operators.rows} total={S.operators.total} label={S.operators.label} />
        <Block rows={S.types.rows} total={S.types.total} label={S.types.label} />
      </div>
    </Collapse>
  );
}

function Rose({ data }: { data: number[][] }) {
  const C = 60, R0 = 12, R1 = 46, HALF = 8.5, RAD = Math.PI / 180;
  const pol = (r: number, a: number) => [C + r * Math.sin(a * RAD), C - r * Math.cos(a * RAD)];
  const sector = (r0: number, r1: number, a0: number, a1: number) => {
    const [x0, y0] = pol(r1, a0), [x1, y1] = pol(r1, a1), [x2, y2] = pol(r0, a1), [x3, y3] = pol(r0, a0);
    return `M${x0},${y0}A${r1},${r1} 0 0 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 0 0 ${x3},${y3}Z`;
  };
  return (
    <svg viewBox="0 0 120 120" className="h-[112px] w-[112px] shrink-0">
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <circle key={f} cx={C} cy={C} r={R0 + f * (R1 - R0)} fill="none" stroke="#15291f" strokeWidth={0.6} strokeDasharray={f === 1 ? "" : "1.5 2"} />
      ))}
      {[0, 90, 180, 270].map((a) => {
        const [x0, y0] = pol(R0, a), [x1, y1] = pol(R1 + 3, a);
        return <line key={a} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#15291f" strokeWidth={0.6} />;
      })}
      {data.map((bins, i) => {
        let acc = 0;
        return bins.map((v, j) => {
          const r0 = R0 + acc * (R1 - R0);
          acc += v;
          const r1 = R0 + acc * (R1 - R0);
          if (v <= 0) return null;
          return <path key={`${i}-${j}`} d={sector(r0, r1, i * 22.5 - HALF, i * 22.5 + HALF)} fill={SPEED[j]} />;
        });
      })}
      <g fill="#6d9582" fontSize="6.5" fontWeight="600" textAnchor="middle">
        <text x={C} y={5}>N</text><text x={116} y={C + 2}>E</text><text x={C} y={119}>S</text><text x={4} y={C + 2}>W</text>
      </g>
    </svg>
  );
}

export function WeatherPanel() {
  const [W, setW] = useState<Weather | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => { loadBomWeather().then(setW).catch(() => setErr(true)); }, []);

  const stat = (v: string, unit: string, label: string) => (
    <div>
      <div className="text-sm font-bold text-[#e5efeb]">{v}<span className="ml-0.5 text-[9px] font-normal text-[#6d9582]">{unit}</span></div>
      <div className="text-[8px] tracking-[0.15em] text-[#557467]">{label}</div>
    </div>
  );

  return (
    <Collapse title="WEATHER">
      {!W ? (
        <div className={`py-4 text-[9px] tracking-[0.2em] text-[#557467] ${err ? "" : "animate-pulse"}`}>
          {err ? "WEATHER DATA UNAVAILABLE" : "LOADING CLIMATE DATA…"}
        </div>
      ) : (
        <>
          <div className="flex gap-4">
            <div className="flex flex-col items-center">
              <Rose data={W.rose} />
              <div className="mt-1 text-[8px] tracking-[0.15em] text-[#557467]">MEAN WIND <b className="text-[#c4d4cc]">{W.meanWind} KT</b></div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex h-1.5 gap-px">
                {W.speed.map((s, i) => <div key={i} style={{ flexBasis: `${s.pct}%`, background: SPEED[i] }} />)}
              </div>
              <div className="mt-1 flex gap-px text-[8px]">
                {W.speed.map((s) => (
                  <div key={s.label} style={{ flexBasis: `${s.pct}%` }} className="min-w-0">
                    <div className="font-bold text-[#c4d4cc]">{s.pct}%</div>
                    <div className="text-[#557467]">{s.label}</div>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {stat(`+${W.meanTemp}`, "°C", "MEAN TEMP")}
                {stat(`${W.minTemp} / ${W.maxTemp}`, "°C", "MIN / MAX")}
                {stat(`${W.precip}%`, "", "PRECIP")}
              </div>
            </div>
          </div>
          <div className="mt-4">
            <Block rows={W.patterns.rows} total={W.patterns.total} label="PATTERNS" />
          </div>
        </>
      )}
    </Collapse>
  );
}