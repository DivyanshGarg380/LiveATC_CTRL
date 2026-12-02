import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const LOCAL = "scripts/overpass.json";
const MIN_VABB_LON = 72.845; // Excludes Juhu Airport (VAJJ) to the west

if (!existsSync(LOCAL)) {
  throw new Error(`Missing ${LOCAL}. Save the raw Overpass JSON there first.`);
}

const elements = JSON.parse(readFileSync(LOCAL, "utf8")).elements ?? [];

const out = { runways: [], taxiways: [], aprons: [], terminals: [], gates: [], stands: [] };
const pts = (e) => (e.geometry ?? []).map((g) => [g.lon, g.lat]);
const inVabb = (coords) => coords.length > 0 && coords.reduce((s, c) => s + c[0], 0) / coords.length >= MIN_VABB_LON;

for (const e of elements) {
  const t = e.tags ?? {}, a = t.aeroway, ref = t.ref ?? t.name;
  if (e.type === "node") {
    if (e.lon < MIN_VABB_LON) continue;
    (a === "gate" ? out.gates : out.stands).push({ ref, pt: [e.lon, e.lat] });
    continue;
  }
  const p = pts(e);
  if (p.length < 2 || !inVabb(p)) continue;

  if (a === "runway") {
    if (t.runway === "displaced_threshold") continue; // Skip displaced thresholds so only main runways render
    out.runways.push({ ref, pts: p });
  } else if (a === "taxiway" || a === "taxilane") {
    out.taxiways.push({ ref, pts: p, lane: a === "taxilane" });
  } else if (a === "apron") {
    out.aprons.push({ pts: p });
  } else if (a === "terminal") {
    out.terminals.push({ pts: p });
  } else if (a === "parking_position") {
    out.stands.push({ ref, pt: p[Math.floor(p.length / 2)] });
  }
}

mkdirSync("src/data", { recursive: true });
writeFileSync("src/data/vabb.json", JSON.stringify(out));

const refs = [...new Set(out.taxiways.filter((t) => !t.lane && t.ref).map((t) => t.ref))].sort();
console.log("runways", out.runways.map((r) => r.ref), "\ntaxiways", refs.length, refs.join(" "));
console.log("gates", out.gates.length, "stands", out.stands.length);