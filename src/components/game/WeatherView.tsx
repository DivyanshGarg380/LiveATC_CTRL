import type { ReactNode } from "react";
import { altim, comp, metar, type Wx } from "../../data/weather";
import { Panel } from "./Panels";

const RWYS: [string, number][] = [["09", 91], ["27", 271], ["14", 136], ["32", 316]];
const pad = (n: number, l = 2) => String(Math.round(n)).padStart(l, "0");
const Row = ({ k, children }: { k: string; children: ReactNode }) => (
  <div className="flex justify-between border-b border-[#10201a] py-1.5 text-xs"><span className="tracking-[0.15em] text-[#557467]">{k}</span><span className="text-[#e5efeb]">{children}</span></div>
);

function Compass({ w }: { w: Wx }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  return (
    <svg viewBox="0 0 200 200" className="h-44 w-44 shrink-0">
      <circle cx="100" cy="100" r="86" fill="none" stroke="#26352f" />
      <circle cx="100" cy="100" r="58" fill="none" stroke="#15291f" />
      {Array.from({ length: 36 }, (_, i) => (
        <line key={i} x1={100 + 86 * Math.sin(rad(i * 10))} y1={100 - 86 * Math.cos(rad(i * 10))} x2={100 + (i % 3 ? 81 : 77) * Math.sin(rad(i * 10))} y2={100 - (i % 3 ? 81 : 77) * Math.cos(rad(i * 10))} stroke="#26352f" />
      ))}
      <g fill="#557467" fontSize="8" textAnchor="middle"><text x="100" y="12">N</text><text x="192" y="103">E</text><text x="100" y="196">S</text><text x="8" y="103">W</text></g>
      {[91, 136].map((h) => (
        <line key={h} x1={100 - 62 * Math.sin(rad(h))} y1={100 + 62 * Math.cos(rad(h))} x2={100 + 62 * Math.sin(rad(h))} y2={100 - 62 * Math.cos(rad(h))} stroke="#cdd9d3" strokeWidth="5" opacity="0.6" />
      ))}
      <g transform={`rotate(${w.dir} 100 100)`}>
        <line x1="100" y1="14" x2="100" y2="78" stroke="#4dcea5" strokeWidth="2" />
        <path d="M100 86 l-6 -12 h12z" fill="#4dcea5" />
      </g>
      <text x="100" y="104" textAnchor="middle" fontSize="16" fontWeight="700" fill="#e5efeb">{w.spd}</text>
      <text x="100" y="114" textAnchor="middle" fontSize="6" fill="#6d9582">{w.gust ? `G${w.gust} ` : ""}KT</text>
    </svg>
  );
}

function Forecast({ w, hour }: { w: Wx; hour: number }) {
  // PLACEHOLDER forecast derived from the current preset
  const pts = Array.from({ length: 12 }, (_, i) => ({
    h: (hour + i + 1) % 24,
    spd: Math.max(0, Math.round(w.spd + 3 * Math.sin(i / 2))),
    temp: Math.round(w.temp - 3 * Math.cos(i / 3)),
  }));
  const tMin = Math.min(...pts.map((p) => p.temp)) - 1, tMax = Math.max(...pts.map((p) => p.temp)) + 1;
  const X = (i: number) => 20 + i * 28;
  const line = pts.map((p, i) => `${X(i)},${70 - ((p.temp - tMin) / (tMax - tMin)) * 60}`).join(" ");
  return (
    <svg viewBox="0 0 360 120" className="w-full">
      {pts.map((p, i) => <rect key={i} x={X(i) - 7} y={110 - Math.min(p.spd, 40) * 1.4 - 12} width={14} height={Math.min(p.spd, 40) * 1.4} fill="#1f5a49" />)}
      <polyline points={line} fill="none" stroke="#4dcea5" strokeWidth="1.5" />
      {pts.map((p, i) => <g key={i}><circle cx={X(i)} cy={70 - ((p.temp - tMin) / (tMax - tMin)) * 60} r="2" fill="#4dcea5" /><text x={X(i)} y={119} fontSize="7" fill="#557467" textAnchor="middle">{pad(p.h)}</text></g>)}
    </svg>
  );
}

export default function WeatherView({ wx, now }: { wx: Wx; now: Date }) {
  const dd = pad(now.getUTCDate()), hh = pad(now.getUTCHours()), mm = pad(now.getUTCMinutes());
  const vis = wx.vis < 550 ? ["BELOW ILS 27 MINIMA", "text-[#e5614f]"] : wx.vis < 1200 ? ["LOW VISIBILITY", "text-[#f5c842]"] : ["ABOVE MINIMA", "text-mint"];
  return (
    <div className="absolute inset-0 top-7 overflow-y-auto p-3">
      <div className="mx-auto grid max-w-[1400px] gap-3 lg:grid-cols-3">
        <Panel title="WIND">
          <div className="flex items-center gap-4 border-t border-[#15291f] p-3">
            <Compass w={wx} />
            <table className="w-full text-xs">
              <thead><tr className="text-[9px] tracking-[0.2em] text-[#557467]"><th className="text-left font-normal">RWY</th><th className="text-left font-normal">HEAD/TAIL</th><th className="text-left font-normal">X-WIND</th></tr></thead>
              <tbody>
                {RWYS.map(([r, h]) => {
                  const c = comp(wx, h);
                  return (
                    <tr key={r} className="border-t border-[#10201a]">
                      <td className="py-1.5 font-bold text-mint">{r}</td>
                      <td className={c.head < -8 ? "text-[#e5614f]" : c.head < 0 ? "text-[#f5c842]" : "text-[#c4d4cc]"}>{Math.abs(c.head)} {c.head >= 0 ? "HEAD" : "TAIL"}</td>
                      <td className="text-[#c4d4cc]">{Math.abs(c.xw)} {c.xw >= 0 ? "R" : "L"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-[#15291f] px-3 py-2 text-[10px] text-[#557467]">RWY 14 tailwind limit for crossing ops: 8 KT (VABB airport briefing).</p>
        </Panel>

        <Panel title="METAR">
          <div className="border-t border-[#15291f] p-3">
            <p className="mb-2 text-[11px] leading-relaxed text-[#9bafa6]">{metar(wx, dd, hh, mm)}</p>
            <Row k="WIND">{pad(wx.dir, 3)}° / {wx.spd} KT{wx.gust ? ` G${wx.gust}` : ""}</Row>
            <Row k="VISIBILITY">{wx.vis >= 9999 ? "10 KM+" : `${wx.vis} M`}</Row>
            <Row k="WEATHER">{wx.wx || "NIL"}</Row>
            <Row k="CLOUD">{wx.clouds}</Row>
            <Row k="TEMP / DEW">{wx.temp} / {wx.dew} °C</Row>
            <Row k="QNH">{wx.qnh} HPA · {altim(wx)}</Row>
            <Row k="TREND">{wx.trend}</Row>
          </div>
        </Panel>

        <Panel title="CONDITIONS">
          <div className="border-t border-[#15291f] p-3">
            <Row k="SESSION WX">{wx.name}</Row>
            <Row k="RUNWAY STATE">{wx.rwy}</Row>
            <Row k="ILS 27 MIN RVR"><span className={vis[1]}>550 M · {vis[0]}</span></Row>
            <Row k="TRANS ALT / LVL">4000 FT / BY ATC</Row>
            <div className="mt-3 text-[9px] tracking-[0.2em] text-[#557467]">RAIN RATE · {wx.rain} MM/H</div>
            <div className="mt-1 h-1.5 bg-[#10201a]"><div className="h-full bg-mint" style={{ width: `${Math.min(100, (wx.rain / 30) * 100)}%` }} /></div>
          </div>
        </Panel>

        <Panel title="FORECAST · NEXT 12 H (WIND BARS, TEMP LINE)" className="lg:col-span-3">
          <div className="border-t border-[#15291f] p-3"><Forecast w={wx} hour={now.getUTCHours()} /></div>
        </Panel>
      </div>
    </div>
  );
}