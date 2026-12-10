import { ORIGIN } from "../data/airfield";
import { toNM } from "../data/radar";

/** tower-view metres → radar NM */
export const mToNM = (x: number, y: number) =>
  toNM(ORIGIN.lat - y / 110540, ORIGIN.lon + x / (111320 * Math.cos((ORIGIN.lat * Math.PI) / 180)));