import { useEffect, useState, type ReactNode } from "react";
import { SettingsProvider } from "./settings";
import Home from "./components/Home";
import AirportSelect from "./components/AirportSelect";
import GameScreen from "./components/game/GameScreen";
import type { Session } from "./types";

type Screen = "home" | "select" | "game";
const OUT_MS = 220;

function Stage({ id, children }: { id: string; children: ReactNode }) {
  const [shown, setShown] = useState({ id, children });
  const [out, setOut] = useState(false);

  useEffect(() => {
    if (id === shown.id) { setShown({ id, children }); return; }
    setOut(true);
    const t = setTimeout(() => { setShown({ id, children }); setOut(false); }, OUT_MS);
    return () => clearTimeout(t);
  }, [id, children]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div key={shown.id} className={out ? "screen-out" : "screen-in"}>{shown.children}</div>;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [session, setSession] = useState<Session | null>(null);
  const [run, setRun] = useState(0);

  const inGame = screen === "game" && !!session;
  const el = inGame ? (
    <GameScreen key={run} session={session!} onExit={() => setScreen("home")} onRestart={() => setRun((r) => r + 1)} />
  ) : screen === "select" ? (
    <AirportSelect onBack={() => setScreen("home")} onStart={(s) => { setSession(s); setScreen("game"); }} />
  ) : (
    <Home onSelectAirport={() => setScreen("select")} />
  );

  return <SettingsProvider><Stage id={inGame ? "game" : screen}>{el}</Stage></SettingsProvider>;
}