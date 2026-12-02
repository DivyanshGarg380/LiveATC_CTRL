import type { Airport } from "./data/airports";

export type ModalKey = "airport" | "how" | "settings" | "about" | "contact" | "support" | "bug";
export type Session = { airport: Airport; duration: number; weather: string; traffic: string; sandbox?: boolean };
