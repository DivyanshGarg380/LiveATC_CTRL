import type { Flight } from "../../data/mock";
import { PLANE_PATH } from "../../lib/geo";

export default function AirfieldView({ flights, selected, onSelect, taxiways }: {
  flights: Flight[]; selected: string; onSelect: (c: string) => void; taxiways: boolean;
}) {
  return (
    <svg viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full">
      <defs>
        <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M50 0H0V50" fill="none" stroke="#0c1d17" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="1000" height="700" fill="url(#grid)" />

      {/* apron */}
      <rect x="520" y="180" width="270" height="110" fill="#0b1712" stroke="#1c3b2d" />
      <text x="655" y="170" textAnchor="middle" fill="#3c8b70" fontSize="11" letterSpacing="3">TERMINAL APRON</text>

      {/* taxiways */}
      <g stroke="#3c8b70" strokeWidth="6" opacity={taxiways ? 0.9 : 0.25}>
        <line x1="180" y1="300" x2="820" y2="300" />
        <line x1="230" y1="300" x2="230" y2="360" />
        <line x1="730" y1="300" x2="730" y2="360" />
        <line x1="620" y1="290" x2="620" y2="300" />
      </g>
      {taxiways && (
        <g fill="#a7c7b9" fontSize="12" textAnchor="middle">
          <text x="500" y="318">A</text><text x="215" y="335">K</text><text x="745" y="335">N</text>
        </g>
      )}

      {/* runways */}
      <g stroke="#2a3f37" strokeWidth="22">
        <line x1="150" y1="360" x2="850" y2="360" />
        <line x1="289" y1="133" x2="671" y2="587" />
      </g>
      <g stroke="#5f7f72" strokeWidth="1.5" strokeDasharray="14 12">
        <line x1="150" y1="360" x2="850" y2="360" />
        <line x1="289" y1="133" x2="671" y2="587" />
      </g>
      <g fill="#a7c7b9" fontSize="14" fontWeight="700" textAnchor="middle">
        <text x="128" y="365">09</text><text x="872" y="365">27</text>
        <text x="276" y="122">14</text><text x="684" y="606">32</text>
      </g>

      {/* aircraft */}
      {flights.map((f) => {
        const on = f.callsign === selected;
        return (
          <g key={f.callsign} className="cursor-pointer" onClick={() => onSelect(f.callsign)}>
            <circle cx={f.x} cy={f.y} r="18" fill="transparent" />
            {on && <circle cx={f.x} cy={f.y} r="16" fill="none" stroke="#50d3a8" strokeWidth="1.5" strokeDasharray="4 3" />}
            <g transform={`translate(${f.x} ${f.y}) rotate(${f.hdg}) scale(1.7)`}>
              <path d={PLANE_PATH} fill={on ? "#63e9ba" : "#f5c842"} />
            </g>
            <text x={f.x + 16} y={f.y - 14} fill={on ? "#a7f3d9" : "#c4d4cc"} fontSize="11" letterSpacing="1">{f.callsign}</text>
          </g>
        );
      })}

      <text x="20" y="680" fill="#3c8b70" fontSize="10" letterSpacing="3">VABB · SCHEMATIC, NOT TO SCALE</text>
    </svg>
  );
}