"use client";

import { useTheme } from "./ThemeProvider";

// The "Naira Moon" switch. Light: a gold ₦ coin in a sunny sky. Dark: the
// coin rolls across and flips into a silver moon, and stars come out.
// Looks are driven by `dark:` classes so the server markup always matches.
export default function ThemeSwitch({ className = "" }) {
  const { resolvedTheme, setPreference } = useTheme();
  const dark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      suppressHydrationWarning
      onClick={() => setPreference(dark ? "light" : "dark")}
      className={`focus-ring press relative inline-block h-8 w-[60px] shrink-0 overflow-hidden rounded-full bg-[linear-gradient(135deg,#e0f2fe,#fef3c7)] shadow-[inset_0_0_0_1.5px_rgb(245_158_11/0.35)] transition-shadow duration-500 dark:bg-[linear-gradient(135deg,#1e1b4b,#0b1026)] dark:shadow-[inset_0_0_0_1.5px_rgb(165_180_252/0.35),0_0_14px_-2px_rgb(99_102_241/0.7)] ${className}`}
    >
      {/* clouds (light) */}
      <span aria-hidden="true" className="absolute right-2 top-[9px] h-1.5 w-3.5 rounded-full bg-[#ffffff]/90 transition-[opacity,transform] duration-500 dark:translate-y-2 dark:opacity-0" />
      <span aria-hidden="true" className="absolute right-3.5 top-[17px] h-[5px] w-[9px] rounded-full bg-[#ffffff]/70 transition-[opacity,transform] duration-500 dark:translate-y-2 dark:opacity-0" />
      {/* stars (dark) */}
      {[
        [9, 8, 2.5, 0.9],
        [17, 19, 1.8, 0.7],
        [24, 9, 1.5, 0.6],
        [12, 24, 1.4, 0.5],
      ].map(([x, y, r, o], i) => (
        <span
          key={i}
          aria-hidden="true"
          className="absolute rounded-full bg-[#e0e7ff] opacity-0 transition-opacity duration-500 dark:opacity-[var(--o)]"
          style={{ left: x, top: y, width: r, height: r, "--o": o, transitionDelay: `${150 + i * 60}ms` }}
        />
      ))}
      {/* the coin: rolls across, then shows its moon side */}
      <span
        aria-hidden="true"
        className="absolute left-[3px] top-[3px] h-[26px] w-[26px] transition-transform duration-500 ease-[cubic-bezier(.5,1.4,.5,1)] [perspective:120px] dark:translate-x-[28px] motion-reduce:transition-none"
      >
        <span className="relative block h-full w-full transition-transform duration-500 [transform-style:preserve-3d] dark:[transform:rotateY(180deg)] motion-reduce:transition-none">
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fef9c3,#fbbf24_55%,#d97706)] text-[13px] font-extrabold text-[#92400e] shadow-[0_0_0_3px_rgb(251_191_36/0.25),0_2px_6px_rgb(217_119_6/0.45)] [backface-visibility:hidden]">
            ₦
          </span>
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#f8fafc,#cbd5e1_55%,#94a3b8)] text-[13px] font-extrabold text-[#334155] shadow-[inset_-5px_-2px_0_rgb(71_85_105/0.55),0_2px_6px_rgb(0_0_0/0.5)] [backface-visibility:hidden] [transform:rotateY(180deg)]">
            ₦
          </span>
        </span>
      </span>
    </button>
  );
}
