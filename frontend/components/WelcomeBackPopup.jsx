"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import Poinsettia from "@/components/Poinsettia";
import { isChristmasSeason } from "@/lib/season";

// Shown once per device after the December 2026 maintenance, until 6 January.
const KEY = "ep-welcome-back-2026-12";
const ITEMS = ["Data", "Airtime", "TV", "Electricity", "WAEC", "JAMB"];

const remember = () => {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // ignore
  }
};

export default function WelcomeBackPopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isChristmasSeason()) return;
    try {
      if (localStorage.getItem(KEY) !== "1") setOpen(true);
    } catch {
      // storage unavailable: skip the popup rather than show it every time
    }
  }, []);

  const close = () => {
    remember();
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      remember();
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#000000]/60 p-4" onClick={close}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-back-title"
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-sm flex-col items-center gap-3 overflow-hidden rounded-[30px] bg-white px-[22px] pb-[22px] text-center shadow-[0_30px_60px_-20px_rgb(0_0_0/0.8)]"
      >
        <div className="relative -mx-[22px] flex h-[150px] w-[calc(100%+44px)] items-center justify-center bg-[linear-gradient(160deg,#7f1d1d,#b91c1c_60%,#166534)]">
          <Poinsettia size={54} className="absolute left-[18px] top-4 rotate-[-18deg] opacity-90" />
          <Poinsettia size={62} className="absolute bottom-2.5 right-3.5 rotate-[14deg] opacity-90" />
          <Poinsettia size={118} />
        </div>
        <h2 id="welcome-back-title" className="mt-1.5 text-[23px] font-bold leading-tight tracking-[-0.01em] text-ink-900">
          We&apos;re back, and sorry for the wait
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-500">
          EscriptPay was down for maintenance and we&apos;re sorry for the inconvenience. Your wallet was safe the whole time.
        </p>
        <ul className="mt-1 grid w-full grid-cols-3 gap-1.5" aria-label="Working again">
          {ITEMS.map((i) => (
            <li key={i} className="flex h-[34px] items-center justify-center gap-1 rounded-full bg-slate-100 text-[12.5px] font-semibold text-ink-900">
              <Check size={13} strokeWidth={3} className="text-[#15803d] dark:text-[#4ade80]" aria-hidden="true" />
              {i}
            </li>
          ))}
        </ul>
        <p className="mt-0.5 text-[15px] font-semibold text-ink-900">Merry Christmas from all of us 🎄</p>
        <button
          type="button"
          onClick={close}
          autoFocus
          className="ep-gradient focus-ring press mt-1 flex h-[52px] w-full items-center justify-center rounded-full text-[16px] font-bold text-[#ffffff]"
        >
          Continue
        </button>
      </section>
    </div>
  );
}
