import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import IndiaMap from "./IndiaMap";
import DocDialog from "./DocDialog";
import { DOCS } from "./legalDocs";
import { ModalHost } from "./Modals";
import type { ModalKey } from "../types";

const LEGEND: [string, string][] = [
  ["bg-[#ffd75e]", "Indian routes"],
  ["bg-[#f5c842]/35", "World overflights"],
];

const glass = "rounded-full border border-mint/15 bg-[#07100d]/60 backdrop-blur-md";

export default function Home({ onSelectAirport }: { onSelectAirport: () => void }) {
  const [modal, setModal] = useState<ModalKey | null>(null);
  const [doc, setDoc] = useState<"privacy" | "terms" | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <main className="relative flex h-screen min-h-[600px] w-full overflow-hidden bg-[#030706] max-md:h-auto max-md:flex-col">
      <Sidebar onOpen={(k) => (k === "airport" ? onSelectAirport() : setModal(k))} />

      <section className="relative flex-1 overflow-hidden max-md:min-h-[520px]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_65%_50%,rgba(21,75,53,0.35),transparent_65%)]" />
        <div className="pointer-events-none absolute inset-y-0 left-0 z-[1] w-1/3 bg-gradient-to-r from-[#030706] to-transparent" />

        {/* <div className={`absolute right-8 top-7 z-[2] flex items-center gap-2 px-4 py-2 text-[10px] tracking-[0.2em] text-[#8fb5a2] ${glass}`}>
          <span className="relative flex h-[7px] w-[7px]">
            <span className="absolute inset-0 animate-ping rounded-full bg-mint/70 motion-reduce:hidden" />
            <span className="relative h-[7px] w-[7px] rounded-full bg-mint shadow-[0_0_12px_#50d3a8]" />
          </span>
          LIVE · INDIAN AIRSPACE
        </div> */}

        {/* wrapper must fill the section: a transformed ancestor becomes the containing block for IndiaMap's absolute positioning */}
        <div className={`pointer-events-none absolute inset-0 transition-opacity duration-[1400ms] ease-out motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}>
          <IndiaMap />
        </div>

        <ul className="absolute bottom-8 left-8 z-[2] flex flex-col gap-2 rounded-2xl border border-mint/10 bg-[#07100d]/60 px-4 py-3 text-[10px] tracking-[0.12em] text-[#7fa391] backdrop-blur-md max-md:hidden">
          {LEGEND.map(([c, l]) => (
            <li key={l} className="flex items-center gap-2.5">
              <span className={`h-2 w-2 rounded-full ${c}`} />
              {l}
            </li>
          ))}
        </ul>

        <div className={`absolute bottom-8 left-1/2 z-[2] flex -translate-x-1/2 gap-5 px-4 py-1.5 text-[9px] tracking-[0.1em] text-[#6d9582] max-md:hidden ${glass}`}>
          <span>68° E — 97° E</span>
          <span>6° N — 37° N</span>
        </div>
      </section>

      <div className="absolute bottom-5 right-6 z-[3] flex gap-6 max-md:static max-md:justify-center max-md:py-4">
        {(["terms", "privacy"] as const).map((k) => (
          <a
            key={k}
            href={`#${k}`}
            onClick={(e) => { e.preventDefault(); setDoc(k); }}
            className="text-[10px] tracking-[0.1em] text-[#71847a] hover:text-mint"
          >
            {k === "terms" ? "TERMS" : "PRIVACY POLICY"}
          </a>
        ))}
      </div>

      {modal && <ModalHost modal={modal} onClose={() => setModal(null)} />}
      {doc && <DocDialog {...DOCS[doc]} onClose={() => setDoc(null)} />}
    </main>
  );
}