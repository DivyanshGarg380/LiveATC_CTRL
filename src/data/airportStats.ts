export type Row = { code?: string; name: string; pct: number };

export const BOM_STATS = {
  operators: {
    total: "25.3M", // India-wide scheduled seats, OAG Nov 2026
    label: "SEATS",
    rows: [
      { name: "INDIGO", pct: 51 }, { name: "AIR INDIA", pct: 13 }, { name: "AIR INDIA EXPRESS", pct: 10 },
      { name: "AKASA AIR", pct: 4 }, { name: "SPICEJET", pct: 2 }, { name: "OTHER", pct: 20 },
    ] as Row[],
  },
  // TODO: still placeholder, no free BOM-specific fleet-mix source. Needs ADS-B (OpenSky) or OAG fleets.
  types: {
    total: 44,
    label: "TYPES",
    rows: [
      { code: "A20N", name: "AIRBUS A320NEO", pct: 24 }, { code: "A321", name: "AIRBUS A321", pct: 15 },
      { code: "B38M", name: "BOEING 737 MAX 8", pct: 9 }, { code: "B738", name: "BOEING 737-800", pct: 8 },
      { code: "B77W", name: "BOEING 777-300ER", pct: 6 }, { name: "OTHER", pct: 38 },
    ] as Row[],
  },
};

export type Weather = {
  meanWind: number;
  rose: number[][];
  speed: { label: string; pct: number }[];
  meanTemp: number; minTemp: number; maxTemp: number; precip: number;
  patterns: { total: number; rows: Row[] };
};

const LABELS = ["0-5", "6-12", "13-22", "23-32", "33+"];
const cond = (c: number) =>
  c <= 1 ? "CLEAR" : c <= 3 ? "CLOUDY" : c <= 48 ? "FOG" : c <= 57 ? "DRIZZLE" : c <= 65 ? "RAIN" : c <= 82 ? "HEAVY RAIN" : "STORM";

let cache: Promise<Weather> | null = null;

export function loadBomWeather(): Promise<Weather> {
  cache ??= (async () => {
    const end = new Date(Date.now() - 5 * 864e5);
    const start = new Date(end.getTime() - 364 * 864e5);
    const f = (d: Date) => d.toISOString().slice(0, 10);
    const url =
      `https://archive-api.open-meteo.com/v1/archive?latitude=19.0887&longitude=72.8679` +
      `&start_date=${f(start)}&end_date=${f(end)}` +
      `&hourly=temperature_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m` +
      `&wind_speed_unit=kn&timezone=Asia%2FKolkata`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const h = (await res.json()).hourly;

    const rose = Array.from({ length: 16 }, () => Array(5).fill(0)), bins = Array(5).fill(0);
    const cnt: Record<string, number> = {}, dayRain: Record<string, number> = {};
    let ws = 0, wn = 0, ts = 0, tn = 0, tmin = 99, tmax = -99;

    for (let i = 0; i < h.time.length; i++) {
      const w = h.wind_speed_10m[i], d = h.wind_direction_10m[i], t = h.temperature_2m[i], c = h.weather_code[i];
      if (w != null && d != null) {
        const b = w < 6 ? 0 : w < 13 ? 1 : w < 23 ? 2 : w < 33 ? 3 : 4;
        rose[Math.round(d / 22.5) % 16][b]++;
        bins[b]++;
        ws += w; wn++;
      }
      if (t != null) { ts += t; tn++; tmin = Math.min(tmin, t); tmax = Math.max(tmax, t); }
      if (c != null) cnt[cond(c)] = (cnt[cond(c)] ?? 0) + 1;
      const day = (h.time[i] as string).slice(0, 10);
      dayRain[day] = (dayRain[day] ?? 0) + (h.precipitation[i] ?? 0);
    }

    const rmax = Math.max(...rose.map((r: number[]) => r.reduce((a, x) => a + x, 0)), 1);
    const days = Object.values(dayRain);
    const sorted = Object.entries(cnt).sort((a, b) => b[1] - a[1]);
    const tot = sorted.reduce((a, [, v]) => a + v, 0) || 1;
    const top = sorted.slice(0, 5).map(([name, v]) => ({ name, pct: Math.round((v / tot) * 100) }));
    const rest = 100 - top.reduce((a, r) => a + r.pct, 0);

    return {
      meanWind: Math.round(ws / (wn || 1)),
      rose: rose.map((r: number[]) => r.map((x) => x / rmax)),
      speed: bins.map((b, i) => ({ label: LABELS[i], pct: Math.round((b / (wn || 1)) * 100) })),
      meanTemp: Math.round(ts / (tn || 1)), minTemp: Math.round(tmin), maxTemp: Math.round(tmax),
      precip: Math.round((days.filter((d) => d >= 0.1).length / days.length) * 100),
      patterns: { total: sorted.length, rows: rest > 0 ? [...top, { name: "OTHER", pct: rest }] : top },
    };
  })().catch((e) => { cache = null; throw e; });
  return cache;
}