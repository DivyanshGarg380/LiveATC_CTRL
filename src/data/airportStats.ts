// PLACEHOLDER VALUES: layout only. Replace with real VABB figures before launch.
export type Row = { code?: string; name: string; pct: number };

export const BOM_STATS = {
  operators: {
    total: 41,
    rows: [
      { name: "INDIGO", pct: 52 }, { name: "AIR INDIA", pct: 20 }, { name: "AKASA AIR", pct: 6 },
      { name: "AIR INDIA EXPRESS", pct: 5 }, { name: "SPICEJET", pct: 4 }, { name: "OTHER", pct: 13 },
    ] as Row[],
  },
  types: {
    total: 44,
    rows: [
      { code: "A20N", name: "AIRBUS A320NEO", pct: 24 }, { code: "A321", name: "AIRBUS A321", pct: 15 },
      { code: "B38M", name: "BOEING 737 MAX 8", pct: 9 }, { code: "B738", name: "BOEING 737-800", pct: 8 },
      { code: "B77W", name: "BOEING 777-300ER", pct: 6 }, { name: "OTHER", pct: 38 },
    ] as Row[],
  },
  weather: {
    meanWind: 13,
    rose: [0.15, 0.1, 0.08, 0.06, 0.05, 0.04, 0.05, 0.08, 0.2, 0.45, 0.8, 1, 0.9, 0.6, 0.35, 0.2], // 16 bins, N clockwise
    speed: [
      { label: "0-5", pct: 14 }, { label: "6-12", pct: 38 }, { label: "13-22", pct: 36 },
      { label: "23-32", pct: 10 }, { label: "33+", pct: 2 },
    ],
    meanTemp: 28, minTemp: 17, maxTemp: 38, precip: 31,
    patterns: {
      total: 8,
      rows: [
        { name: "CLEAR", pct: 34 }, { name: "HAZE", pct: 24 }, { name: "BROKEN CLOUD", pct: 18 },
        { name: "HEAVY RAIN", pct: 12 }, { name: "WINDY", pct: 7 }, { name: "OTHER", pct: 5 },
      ] as Row[],
    },
  },
};