import fs from "node:fs";
import path from "node:path";

const LOCAL = "scripts/overpass.json";
const OUT_FILE = "src/data/vabb.json";
const MIN_VABB_LON = 72.845;

const raw = JSON.parse(fs.readFileSync(LOCAL, "utf8"));
const nodes = new Map();

for (const el of raw.elements || []) {
  if (el.type === "node") nodes.set(el.id, [el.lon, el.lat]);
}

const getCoords = (el) => {
  if (Array.isArray(el.geometry)) return el.geometry.map((p) => [p.lon, p.lat]);
  if (Array.isArray(el.nodes)) return el.nodes.map((id) => nodes.get(id)).filter(Boolean);
  return [];
};

const isInsideVABB = (coords) => {
  if (!coords.length) return false;
  const avgLon = coords.reduce((sum, c) => sum + c[0], 0) / coords.length;
  return avgLon >= MIN_VABB_LON;
};

const out = {
  airport: "VABB",
  center: [72.8679, 19.0896],
  runways: [],
  displacedThresholds: [],
  taxiways: [],
  aprons: [],
  terminals: [],
  gates: [],
  stands: [],
};

for (const el of raw.elements || []) {
  if (!el.tags) continue;
  const { aeroway, runway, ref, name, surface, width } = el.tags;

  if (el.type === "node") {
    if (el.lon < MIN_VABB_LON) continue;
    if (aeroway === "gate") out.gates.push({ id: el.id, ref: ref || name || "", coords: [el.lon, el.lat] });
    if (aeroway === "parking_position") out.stands.push({ id: el.id, ref: ref || name || "", coords: [el.lon, el.lat] });
    continue;
  }

  if (el.type === "way") {
    const coords = getCoords(el);
    if (!isInsideVABB(coords)) continue;

    if (aeroway === "runway") {
      const item = { id: el.id, ref: ref || name || "", surface: surface || "asphalt", width: width ? Number(width) : 45, coords };
      if (runway === "displaced_threshold") out.displacedThresholds.push(item);
      else out.runways.push(item);
    } else if (aeroway === "taxiway") {
      out.taxiways.push({ id: el.id, ref: ref || name || "", coords });
    } else if (aeroway === "apron") {
      out.aprons.push({ id: el.id, name: name || "", coords });
    } else if (aeroway === "terminal") {
      out.terminals.push({ id: el.id, name: name || "", coords });
    } else if (aeroway === "parking_position") {
      out.stands.push({ id: el.id, ref: ref || name || "", coords: coords[coords.length - 1], line: coords });
    }
  }
}

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify(out, null, 2));
console.log(`Runways: ${out.runways.length}, Taxiways: ${out.taxiways.length}, Aprons: ${out.aprons.length}, Terminals: ${out.terminals.length}, Gates: ${out.gates.length}, Stands: ${out.stands.length}`);