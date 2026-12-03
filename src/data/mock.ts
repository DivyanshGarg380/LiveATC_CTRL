export type Flight = {
  callsign: string; type: string; wake: "L" | "M" | "H";
  kind: "DEP" | "ARR"; status: string; parking: string; time: string; route: string;
  sid?: string; rwy: string; gs: number; alt: number;
  x: number; y: number; hdg: number;
};

const f = (o: Omit<Flight, "x" | "y" | "hdg" | "time">): Flight => ({ time: "", x: 0, y: 0, hdg: 0, ...o });

export const FLIGHTS: Flight[] = [
  f({ callsign: "AXB1128", type: "B738", wake: "M", kind: "DEP", status: "AT STAND", parking: "", route: "", sid: "RAXE1A", rwy: "27", gs: 0, alt: 39 }),
  f({ callsign: "IGO5112", type: "A20N", wake: "M", kind: "DEP", status: "PUSHBACK", parking: "", route: "", sid: "ANOL1A", rwy: "27", gs: 2, alt: 39 }),
  f({ callsign: "AIC677", type: "A21N", wake: "M", kind: "DEP", status: "TAXI", parking: "", route: "H N1", sid: "VEVA1A", rwy: "27", gs: 18, alt: 39 }),
  f({ callsign: "AKJ1103", type: "B38M", wake: "M", kind: "DEP", status: "HOLDING", parking: "", route: "N", sid: "ANOL1A", rwy: "27", gs: 0, alt: 39 }),
  f({ callsign: "AIC131", type: "B77W", wake: "H", kind: "DEP", status: "LINE UP", parking: "", route: "", sid: "RAXE1A", rwy: "27", gs: 0, alt: 39 }),
  f({ callsign: "UAE505", type: "B77W", wake: "H", kind: "ARR", status: "FINAL", parking: "", route: "", rwy: "27", gs: 142, alt: 1200 }),
  f({ callsign: "IGO2208", type: "A320", wake: "M", kind: "ARR", status: "FINAL", parking: "", route: "", rwy: "27", gs: 150, alt: 2100 }),
  f({ callsign: "SEJ412", type: "B738", wake: "M", kind: "ARR", status: "VACATING", parking: "", route: "N7", rwy: "27", gs: 24, alt: 39 }),
];

export const COLUMNS: { name: string; states: string[] }[] = [
  { name: "DEPARTURES", states: ["AT STAND", "PUSHBACK"] },
  { name: "TAXI", states: ["TAXI", "HOLDING", "VACATING", "LANDED"] },
  { name: "TAKEOFF", states: ["LINE UP", "TAKEOFF"] },
  { name: "LANDING", states: ["FINAL"] },
];

export type Sched = { callsign: string; type: string; from: string; to: string; spot: string; ob: string; obD: string; t: string; tD: string };

export const DEPARTURES: Sched[] = [
  { callsign: "AXB1128", type: "B738", from: "VABB", to: "OMDB", spot: "STAND A4", ob: "10:31", obD: "-0:12", t: "10:40", tD: "-3:20" },
  { callsign: "IGO5112", type: "A20N", from: "VABB", to: "VIDP", spot: "STAND A7", ob: "10:34", obD: "-0:35", t: "10:44", tD: "-8:10" },
  { callsign: "AIC677", type: "A21N", from: "VABB", to: "VOBL", spot: "STAND V11", ob: "10:36", obD: "-0:59", t: "10:46", tD: "-5:58" },
  { callsign: "AKJ1103", type: "B38M", from: "VABB", to: "VAGO", spot: "STAND 12", ob: "10:39", obD: "", t: "10:49", tD: "" },
  { callsign: "AIC131", type: "B77W", from: "VABB", to: "WSSS", spot: "STAND 49", ob: "10:42", obD: "", t: "10:55", tD: "" },
  { callsign: "SEJ806", type: "B738", from: "VABB", to: "VECC", spot: "GATE 14", ob: "10:48", obD: "", t: "10:58", tD: "" },
];

export const ARRIVALS: Sched[] = [
  { callsign: "UAE505", type: "B77W", from: "OMDB", to: "VABB", spot: "STAND 50", ob: "10:15", obD: "", t: "10:41", tD: "-4:58" },
  { callsign: "IGO2208", type: "A320", from: "VAPO", to: "VABB", spot: "GATE 9", ob: "10:18", obD: "", t: "10:43", tD: "-7:03" },
  { callsign: "SEJ412", type: "B738", from: "VOHS", to: "VABB", spot: "GATE 11", ob: "10:24", obD: "", t: "10:38", tD: "-13:45" },
  { callsign: "AIC864", type: "A359", from: "EGLL", to: "VABB", spot: "STAND 53", ob: "10:24", obD: "", t: "10:49", tD: "-20:51" },
  { callsign: "AKJ1171", type: "B38M", from: "VIDP", to: "VABB", spot: "GATE 17", ob: "10:33", obD: "", t: "10:52", tD: "-23:18" },
  { callsign: "QTR570", type: "A359", from: "OTHH", to: "VABB", spot: "STAND 48", ob: "10:36", obD: "", t: "10:58", tD: "-26:02" },
];