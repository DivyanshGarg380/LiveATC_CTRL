import { useState } from "react";
import Sidebar from "./Sidebar";
import IndiaMap from "./IndiaMap";
import { ModalHost } from "./Modals";
import type { ModalKey, Session } from "../types";

export default function Home({ onSelectAirport }: { onSelectAirport: () => void }) {
  const [modal, setModal] = useState<ModalKey | null>(null);

  return (
    <main className="relative flex h-screen min-h-[600px] w-full overflow-hidden bg-[#030706] max-md:h-auto max-md:flex-col">
      <Sidebar onOpen={(k) => (k === "airport" ? onSelectAirport() : setModal(k))} />

      <section className="relative flex-1 overflow-hidden max-md:min-h-[520px]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_65%_50%,rgba(21,75,53,0.3),transparent_65%)]" />
        <div className="pointer-events-none absolute inset-y-0 left-0 z-[1] w-1/3 bg-gradient-to-r from-[#030706] to-transparent" />

        <div className="absolute right-10 top-8 z-[2] flex items-center gap-2 text-[10px] tracking-[0.2em] text-[#6d9582]">
          <span className="h-[7px] w-[7px] rounded-full bg-mint shadow-[0_0_12px_#50d3a8]" />
          LIVE · INDIAN AIRSPACE
        </div>

        <IndiaMap />

        <div className="absolute bottom-9 left-1/2 z-[2] flex -translate-x-1/2 gap-6 text-[9px] tracking-[0.1em] text-[#557467] max-md:hidden">
          <span>68° E — 97° E</span>
          <span>6° N — 37° N</span>
        </div>
      </section>

      <a className="absolute bottom-5 right-6 z-[3] text-[10px] tracking-[0.1em] text-[#71847a] hover:text-mint max-md:hidden" href="#">
        PRIVACY POLICY
      </a>

      {modal && <ModalHost modal={modal} onClose={() => setModal(null)} />}
    </main>
  );
}