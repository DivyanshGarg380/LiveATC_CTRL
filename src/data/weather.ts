export type Wx = {
  name: string; dir: number; spd: number; gust?: number; vis: number; wx: string; clouds: string;
  temp: number; dew: number; qnh: number; trend: string; rain: number; rwy: string;
};

// PLACEHOLDER presets: tune against real VABB climatology
const P: Record<string, Wx> = {
  CLEAR:   { name: "CLEAR",   dir: 270, spd: 8,  vis: 9999, wx: "",    clouds: "FEW030",        temp: 32, dew: 22, qnh: 1010, trend: "NOSIG",          rain: 0,  rwy: "DRY" },
  HAZE:    { name: "HAZE",    dir: 270, spd: 8,  vis: 4000, wx: "HZ",  clouds: "FEW020 SCT100", temp: 31, dew: 24, qnh: 1008, trend: "NOSIG",          rain: 0,  rwy: "DRY" },
  RAIN:    { name: "RAIN",    dir: 250, spd: 12, vis: 3000, wx: "RA",  clouds: "BKN012",        temp: 27, dew: 25, qnh: 1006, trend: "TEMPO 1500 +RA", rain: 6,  rwy: "WET" },
  MONSOON: { name: "MONSOON", dir: 250, spd: 22, gust: 34, vis: 1500, wx: "+RA", clouds: "BKN008 OVC015", temp: 26, dew: 25, qnh: 1002, trend: "BECMG 1000 +RA", rain: 28, rwy: "WET / STANDING WATER" },
  FOG:     { name: "FOG",     dir: 320, spd: 2,  vis: 300,  wx: "FG",  clouds: "VV001",         temp: 20, dew: 19, qnh: 1014, trend: "BECMG 0800",     rain: 0,  rwy: "DAMP" },
};

export const wxFor = (name: string): Wx => {
  const k = name === "RANDOM" ? ["CLEAR", "HAZE", "RAIN", "MONSOON", "FOG"][Math.floor(Math.random() * 5)] : name;
  return { ...(P[k] ?? P.HAZE) };
};

const p = (n: number, l: number) => String(Math.round(n)).padStart(l, "0");
export const windStr = (w: Wx) => `${p(w.dir, 3)}${p(w.spd, 2)}${w.gust ? `G${p(w.gust, 2)}` : ""}KT`;
export const visStr = (w: Wx) => (w.vis >= 9999 ? "9999" : p(w.vis, 4));
export const altim = (w: Wx) => `A${Math.round(w.qnh * 2.953)}`;
export const metar = (w: Wx, dd: string, hh: string, mm: string) =>
  `METAR VABB ${dd}${hh}${mm}Z ${windStr(w)} ${visStr(w)} ${[w.wx, w.clouds].filter(Boolean).join(" ")} ${p(w.temp, 2)}/${p(w.dew, 2)} Q${w.qnh} ${w.trend}`;

/** head (+) / tail (-) and crosswind (+ from right) in knots for a runway heading */
export const comp = (w: Wx, hdg: number) => {
  const a = ((w.dir - hdg) * Math.PI) / 180;
  return { head: Math.round(w.spd * Math.cos(a)), xw: Math.round(w.spd * Math.sin(a)) };
};
export const activeRwy = (w: Wx) => (comp(w, 271).head >= 0 ? "27" : "09");