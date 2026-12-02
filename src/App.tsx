import { useState } from "react";
import { SettingsProvider } from "./settings";
import Home from "./components/Home";
import AirportSelect from "./components/AirportSelect";
import GameScreen from "./components/game/GameScreen";
import type { Session } from "./types";

type Screen = "home" | "select" | "game";

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [session, setSession] = useState<Session | null>(null);
  const [run, setRun] = useState(0);

  return (
    <SettingsProvider>
      {screen === "game" && session ? (
        <GameScreen key={run} session={session} onExit={() => setScreen("home")} onRestart={() => setRun((r) => r + 1)} />
      ) : screen === "select" ? (
        <AirportSelect onBack={() => setScreen("home")} onStart={(s) => { setSession(s); setScreen("game"); }} />
      ) : (
        <Home onSelectAirport={() => setScreen("select")} />
      )}
    </SettingsProvider>
  );
}