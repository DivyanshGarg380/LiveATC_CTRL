import type { LL } from "../lib/geo";

export type Airport = { code: string; icao: string; city: string; c: LL; live?: boolean; intl?: boolean };

export const AIRPORTS: Airport[] = [
  { code: "BOM", icao: "VABB", city: "Mumbai", c: [72.87, 19.09], live: true },
  { code: "DEL", icao: "VIDP", city: "Delhi", c: [77.1, 28.56] },
  { code: "BLR", icao: "VOBL", city: "Bengaluru", c: [77.71, 13.2] },
  { code: "HYD", icao: "VOHS", city: "Hyderabad", c: [78.43, 17.24] },
  { code: "MAA", icao: "VOMM", city: "Chennai", c: [80.17, 12.99] },
  { code: "CCU", icao: "VECC", city: "Kolkata", c: [88.45, 22.65] },
  { code: "AMD", icao: "VAAH", city: "Ahmedabad", c: [72.63, 23.08] },
  { code: "PNQ", icao: "VAPO", city: "Pune", c: [73.92, 18.58] },
  { code: "GOI", icao: "VAGO", city: "Goa", c: [73.83, 15.38] },
  { code: "COK", icao: "VOCI", city: "Kochi", c: [76.4, 10.15] },
  { code: "JAI", icao: "VIJP", city: "Jaipur", c: [75.81, 26.82] },
  { code: "LKO", icao: "VILK", city: "Lucknow", c: [80.88, 26.76] },
  { code: "PAT", icao: "VEPT", city: "Patna", c: [85.09, 25.59] },
  { code: "GAU", icao: "VEGT", city: "Guwahati", c: [91.59, 26.11] },
  { code: "NAG", icao: "VANP", city: "Nagpur", c: [79.05, 21.09] },
  { code: "BBI", icao: "VEBS", city: "Bhubaneswar", c: [85.82, 20.24] },
  { code: "IDR", icao: "VAID", city: "Indore", c: [75.8, 22.72] },
  { code: "TRV", icao: "VOTV", city: "Thiruvananthapuram", c: [76.92, 8.48] },
  { code: "SXR", icao: "VISR", city: "Srinagar", c: [74.77, 33.99] },
  { code: "ATQ", icao: "VIAR", city: "Amritsar", c: [74.8, 31.71] },
  { code: "DXB", icao: "OMDB", city: "Dubai", c: [55.36, 25.25], intl: true },
  { code: "DOH", icao: "OTHH", city: "Doha", c: [51.56, 25.27], intl: true },
  { code: "SIN", icao: "WSSS", city: "Singapore", c: [103.99, 1.36], intl: true },
  { code: "BKK", icao: "VTBS", city: "Bangkok", c: [100.75, 13.69], intl: true },
  { code: "CMB", icao: "VCBI", city: "Colombo", c: [79.88, 7.18], intl: true },
  { code: "DAC", icao: "VGHS", city: "Dhaka", c: [90.4, 23.84], intl: true },
  { code: "KTM", icao: "VNKT", city: "Kathmandu", c: [85.36, 27.7], intl: true },
];

export const ap = (code: string) => AIRPORTS.find((a) => a.code === code)!;

const from = (h: string, l: string[]) => l.map((c) => [h, c] as [string, string]);

export const PAIRS: [string, string][] = [
  ...from("BOM", ["DEL", "BLR", "HYD", "MAA", "CCU", "AMD", "PNQ", "GOI", "COK", "JAI", "LKO", "PAT", "GAU", "NAG", "BBI", "IDR", "TRV", "SXR", "ATQ", "DXB", "DOH", "SIN", "BKK", "CMB", "DAC", "KTM"]),
  ...from("DEL", ["BLR", "HYD", "MAA", "CCU", "AMD", "GOI", "COK", "JAI", "LKO", "PAT", "GAU", "SXR", "ATQ", "DXB", "KTM", "BBI", "NAG", "IDR", "DOH", "BKK"]),
  ...from("BLR", ["HYD", "MAA", "CCU", "COK", "GOI", "PNQ", "TRV", "SIN", "AMD", "NAG"]),
  ...from("HYD", ["CCU", "MAA", "GOI", "PNQ", "COK", "NAG", "BBI"]),
  ...from("MAA", ["CCU", "COK", "SIN", "CMB", "TRV"]),
  ...from("CCU", ["GAU", "BKK", "DAC", "PAT", "BBI"]),
  ...from("COK", ["DXB", "TRV", "DOH"]),
  ...from("AMD", ["DXB"]),
  ...from("JAI", ["DXB"]),
];