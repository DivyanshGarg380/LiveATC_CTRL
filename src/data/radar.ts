const dm = (d: number, m: number) => d + m / 60;

/** Mumbai VOR (BBB) is the scope centre. Positions below are from the VABB chart pages */
export const BBB = { lat: dm(19, 5.2), lon: dm(72, 52.5) };
export const toNM = (lat: number, lon: number) => ({
  x: (lon - BBB.lon) * 60 * Math.cos((BBB.lat * Math.PI) / 180), // east
  y: (lat - BBB.lat) * 60,                                        // north
});
export const ARP = toNM(dm(19, 5.5), dm(72, 52.0));

export type Fix = { n: string; lat: number; lon: number; k: "hold" | "wpt" | "vor" };
const FIX_LL: Fix[] = [
  { n: "EMRAK", lat: dm(19, 25.2), lon: dm(73, 52.3), k: "hold" },
  { n: "IGBAN", lat: dm(20, 2.8), lon: dm(73, 11.7), k: "hold" },
  { n: "KETOR", lat: dm(18, 25.7), lon: dm(72, 4.4), k: "hold" },
  { n: "MOLGO", lat: dm(18, 9.6), lon: dm(73, 23.1), k: "hold" },
  { n: "POKON", lat: dm(19, 46.3), lon: dm(72, 4.6), k: "hold" },
  { n: "ANOLI", lat: dm(19, 18.1), lon: dm(72, 44.4), k: "wpt" },
  { n: "RAXET", lat: dm(19, 9.4), lon: dm(72, 5.9), k: "wpt" },
  { n: "VEVAK", lat: dm(18, 46.6), lon: dm(72, 44.6), k: "wpt" },
  { n: "ALBAP", lat: dm(19, 22.0), lon: dm(73, 1.6), k: "wpt" },
  { n: "DOGAP", lat: dm(18, 48.6), lon: dm(73, 25.0), k: "wpt" },
  { n: "XOPAL", lat: dm(19, 27.7), lon: dm(72, 53.4), k: "wpt" },
  { n: "ONAGI", lat: dm(18, 53.2), lon: dm(72, 59.3), k: "wpt" },
  { n: "SABKA", lat: dm(18, 46.9), lon: dm(72, 57.4), k: "wpt" },
  { n: "BBB", lat: BBB.lat, lon: BBB.lon, k: "vor" },
  { n: "PUN", lat: dm(18, 34.8), lon: dm(73, 54.9), k: "vor" },
];
export const FIXES = FIX_LL.map((f) => ({ ...f, ...toNM(f.lat, f.lon) }));

export type Target = { callsign: string; type: string; x: number; y: number; hdg: number; gs: number; alt: number };

// PLACEHOLDER approach-controlled traffic, still with APP (NM from BBB: x east, y north)
export const EXTRA_TARGETS: Target[] = [
  { callsign: "AIC864", type: "A359", x: 15.5, y: 0.3, hdg: 271, gs: 180, alt: 5200 },
  { callsign: "QTR570", type: "A359", x: 19, y: 6.5, hdg: 255, gs: 200, alt: 6000 },
  { callsign: "AKJ1171", type: "B38M", x: -7, y: 13, hdg: 150, gs: 210, alt: 5000 },
];