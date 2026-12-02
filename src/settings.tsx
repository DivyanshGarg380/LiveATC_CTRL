import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Settings = {
  text: "small" | "normal" | "big";
  display: "default" | "crt";
  ui: number;
  radio: number;
  aircraft: number;
  mute: boolean;
};

const DEFAULTS: Settings = { text: "normal", display: "default", ui: 100, radio: 100, aircraft: 100, mute: false };
const KEY = "vyom-settings";

const load = (): Settings => {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULTS;
  }
};

const Ctx = createContext<{ s: Settings; set: (p: Partial<Settings>) => void }>({ s: DEFAULTS, set: () => {} });
export const useSettings = () => useContext(Ctx);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState(load);

  useEffect(() => {
    document.documentElement.dataset.text = s.text;
    document.documentElement.dataset.display = s.display;
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {}
  }, [s]);

  return <Ctx.Provider value={{ s, set: (p) => setS((o) => ({ ...o, ...p })) }}>{children}</Ctx.Provider>;
}