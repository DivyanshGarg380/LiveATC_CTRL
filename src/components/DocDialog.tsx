import { useEffect, useRef, useState, type ReactNode } from "react";

export type DocSection = { id: string; title: string; body: ReactNode };
export type DocProps = { title: string; meta?: string; intro?: ReactNode; sections: DocSection[] };

const css = `
@keyframes dlg-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes dlg-bg{from{opacity:0}to{opacity:1}}
.dlg{animation:dlg-in .22s cubic-bezier(.2,.7,.2,1)}.dlg-bg{animation:dlg-bg .2s ease-out}
@media (prefers-reduced-motion:reduce){.dlg,.dlg-bg{animation:none}}
.dlg-scroll{scrollbar-width:thin;scrollbar-color:#1f5a45 transparent}
`;
const WIDTH = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-4xl" };
const FOCUSABLE = "a[href],button:not([disabled]),input,textarea,select";

/** Shared dialog shell used by every popup: focus trap, scroll lock, Esc, backdrop, header. */
export function Shell({
  title, meta, onClose, size = "sm", tall, flush, children,
}: { title: string; meta?: string; onClose: () => void; size?: keyof typeof WIDTH; tall?: boolean; flush?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose; // keep effect stable even if the parent passes a new fn each render

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!box.current?.contains(document.activeElement)) box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return closeRef.current();
      if (e.key !== "Tab" || !box.current) return;
      const f = box.current.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1], cur = document.activeElement;
      if (e.shiftKey && (cur === first || cur === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);

  return (
    <div
      className="dlg-bg fixed inset-0 z-50 flex items-end justify-center bg-[#030706]/85 backdrop-blur-sm md:items-center md:p-8"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <style>{css}</style>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        tabIndex={-1}
        className={`dlg flex max-h-[92vh] w-full ${WIDTH[size]} flex-col border border-[#1c4a3b] bg-[#060e0b] shadow-[0_40px_120px_rgba(0,0,0,0.75)] outline-none ${tall ? "h-[92vh] md:h-[min(700px,86vh)]" : ""}`}
      >
        <div className="h-[3px] shrink-0 bg-mint" />
        <header className="flex shrink-0 items-start justify-between gap-6 border-b border-[#14302a] px-7 py-5">
          <div>
            <h2 id="dlg-title" className="text-[22px] font-semibold leading-tight tracking-tight text-white">{title}</h2>
            {meta && <p className="mt-1 text-xs text-[#6d9582]">{meta}</p>}
          </div>
          <button
            onClick={onClose}
            className="flex shrink-0 items-center gap-2.5 border border-[#1c4a3b] px-3 py-1.5 text-xs text-[#9bb5a8] transition-colors hover:border-mint hover:text-mint focus-visible:outline focus-visible:outline-2 focus-visible:outline-mint"
          >
            Close
            <kbd className="border border-[#1c4a3b] px-1 text-[10px] leading-4 text-[#6d9582] max-md:hidden">Esc</kbd>
          </button>
        </header>
        <div className={flush ? "flex min-h-0 flex-1 flex-col" : "dlg-scroll min-h-0 flex-1 overflow-y-auto px-7 py-6"}>{children}</div>
      </div>
    </div>
  );
}

/** Long-form document: section rail + scroll-spy. */
export default function DocDialog({ title, meta, intro, sections, onClose }: DocProps & { onClose: () => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (es) => { const v = es.find((e) => e.isIntersecting); if (v) setActive(v.target.id.replace("sec-", "")); },
      { root, rootMargin: "0px 0px -70% 0px" }
    );
    root.querySelectorAll("[data-sec]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  const go = (id: string) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    setActive(id);
  };

  return (
    <Shell title={title} meta={meta} onClose={onClose} size="lg" tall flush>
      <div className="grid min-h-0 flex-1 md:grid-cols-[200px_1fr]">
        <nav aria-label="Sections" className="dlg-scroll overflow-y-auto border-r border-[#14302a] py-5 max-md:hidden">
          {sections.map((s) => (
            <button
              key={s.id}
              onClick={() => go(s.id)}
              aria-current={active === s.id}
              className={`block w-full border-l-2 py-2 pl-6 pr-4 text-left text-[13px] transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-mint ${
                active === s.id ? "border-mint text-white" : "border-transparent text-[#6d9582] hover:text-[#b4d0c3]"
              }`}
            >
              {s.title}
            </button>
          ))}
        </nav>
        <div ref={scroller} className="dlg-scroll min-h-0 overflow-y-auto px-7 py-7 md:px-10">
          <div className="max-w-[62ch]">
            {intro && <div className="mb-8 text-[15px] leading-7 text-[#c4d9ce]">{intro}</div>}
            {sections.map((s) => (
              <section key={s.id} id={`sec-${s.id}`} data-sec className="scroll-mt-2 border-t border-[#14302a] py-6 first:border-t-0 first:pt-0">
                <h3 className="mb-3 text-base font-semibold text-white">{s.title}</h3>
                <div className="space-y-3 text-sm leading-7 text-[#9bb5a8]">{s.body}</div>
              </section>
            ))}
            <div className="h-8" />
          </div>
        </div>
      </div>
    </Shell>
  );
}