export type Flight = {
  callsign: string; type: string; kind: "DEP" | "ARR"; status: string;
  parking: string; time: string; route: string; x: number; y: number; hdg: number;
};

export const FLIGHTS: Flight[] = [
  { callsign: "IGO5112", type: "A320", kind: "DEP", status: "AT STAND", parking: "B12", time: "10:05", route: "BOM > DEL", x: 560, y: 220, hdg: 0 },
  { callsign: "AIC677", type: "A21N", kind: "DEP", status: "TAXI", parking: "A04", time: "10:08", route: "BOM > BLR", x: 700, y: 300, hdg: 270 },
  { callsign: "AKJ1103", type: "B38M", kind: "DEP", status: "HOLDING", parking: "B07", time: "10:10", route: "BOM > GOI", x: 260, y: 300, hdg: 90 },
  { callsign: "AIC131", type: "B77W", kind: "DEP", status: "PUSHBACK", parking: "A01", time: "10:14", route: "BOM > DXB", x: 620, y: 235, hdg: 180 },
  { callsign: "UAE505", type: "B77W", kind: "ARR", status: "FINAL", parking: "A02", time: "10:09", route: "DXB > BOM", x: 890, y: 360, hdg: 270 },
  { callsign: "IGO2208", type: "A320", kind: "ARR", status: "FINAL", parking: "B03", time: "10:12", route: "PNQ > BOM", x: 975, y: 360, hdg: 270 },
  { callsign: "SEJ412", type: "B738", kind: "ARR", status: "VACATING", parking: "B09", time: "10:06", route: "HYD > BOM", x: 330, y: 325, hdg: 0 },
  { callsign: "AIX1128", type: "B738", kind: "ARR", status: "LANDED", parking: "B05", time: "10:02", route: "CCU > BOM", x: 230, y: 300, hdg: 90 },
];