import { Plane } from "lucide-react";
import { BRAND } from "../brand";
import type { ModalKey } from "../types";

const MENU: { label: string; key: ModalKey }[] = [
  { label: "HOW TO PLAY", key: "how" },
  { label: "SETTINGS", key: "settings" },
  { label: "ABOUT", key: "about" },
  { label: "CONTACT", key: "contact" },
  { label: `SUPPORT ${BRAND.a}`, key: "support" },
];

export default function Sidebar({ onOpen }: { onOpen: (k: ModalKey) => void }) {
  return (
    <aside className="relative z-[2] flex w-[45%] min-w-[420px] flex-col justify-center pl-[13vw] max-md:w-full max-md:min-w-0 max-md:px-6 max-md:py-12">
      <div>
        <div className="flex w-fit border-4 border-[#f1f4f2] text-[62px] font-medium leading-none tracking-[-2px] max-md:text-[44px]">
          <div className="flex h-[74px] items-center bg-[#f1f4f2] px-[18px] text-[#030706] shadow-[inset_0_0_0_4px_#f1f4f2,inset_0_0_0_7px_#030706] max-md:h-[54px]">
            {BRAND.a}
          </div>
          <div className="flex items-center px-[18px] text-[#f1f4f2]">{BRAND.b}</div>
        </div>

        <p className="mt-[23px] text-[11px] leading-[1.7] tracking-[0.05em] text-[#9baca5]">
          CONTROLLERS HANDLED <span className="font-bold text-[#50d3a8]">1,753,297</span> AIRCRAFT IN THE LAST 30 DAYS!
        </p>

        <nav className="ml-[70px] mt-10 flex flex-col items-start gap-5 max-md:ml-0">
          <button
            onClick={() => onOpen("airport")}
            className="rounded-[3px] bg-mint px-[26px] py-[14px] text-[17px] font-bold tracking-[0.3em] text-[#03110c] shadow-[0_0_30px_rgba(77,206,165,0.25)] transition hover:bg-[#72e5bf] hover:shadow-[0_0_40px_rgba(77,206,165,0.4)]"
          >
            SELECT AIRPORT
          </button>

          {MENU.map(({ label, key }) => (
            <button key={key} onClick={() => onOpen(key)} className="flex items-center text-sm font-bold tracking-[0.2em] text-[#9bafa6] transition-colors hover:text-[#50d3a8]">
              {label}
              {key === "how" && <span className="ml-6 text-[11px] tracking-[0.1em] text-[#419d7d] max-lg:hidden">&lt; FOR NEW PLAYERS</span>}
            </button>
          ))}
        </nav>
      </div>

      <footer className="absolute bottom-[22px] left-7 max-md:hidden">
        <div className="flex items-center gap-2 text-[27px] font-extrabold tracking-[-1px] text-[#dce8e3]">
          <Plane size={26} fill="currentColor" />
          {BRAND.a}
        </div>
        <p className="ml-[34px] text-[9px] leading-[1.4] tracking-[0.05em] text-[#65766e]">
         AN INDEPENDENT AVIATION PROJECT
          <br />© 2026 LIVE. All rights reserved.
        </p>
      </footer>
    </aside>
  );
}