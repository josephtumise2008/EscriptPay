"use client";

import { Wrench, Wallet, LogOut, Mail } from "lucide-react";
import Logo from "@/components/Logo";
import { useWallet } from "@/lib/wallet-context";
import { useLogout } from "@/hooks/useLogout";
import { formatNaira } from "@/lib/format";
import { BUSINESS } from "@/lib/data";

// Shown to customers while maintenance mode is on (backend MAINTENANCE_MODE).
export default function MaintenanceScreen({ name }) {
  const { balance } = useWallet();
  const { logout, busy } = useLogout();
  const first = (name || "").split(" ")[0];

  return (
    <div className="app-skin flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-3">
        <div className="mb-2 flex justify-center">
          <Logo size={34} />
        </div>

        <section className="card flex flex-col items-center gap-3 rounded-[26px] px-6 py-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#fef3c7] text-[#b45309] dark:bg-[#3a2a08] dark:text-[#fcd34d]">
            <Wrench size={30} aria-hidden="true" />
          </span>
          <h1 className="text-[22px] font-bold tracking-[-0.01em] text-ink-900">EscriptPay is down for maintenance</h1>
          <p className="text-[15px] leading-relaxed text-ink-500">
            {first ? `Hi ${first}, we're` : "We're"} fixing a few things so every order goes through smoothly.{" "}
            <b className="text-ink-900">We&apos;ll be back within 48 hours.</b>
          </p>
          <p className="text-[15px] font-semibold text-ink-900">Sorry for the inconvenience.</p>
        </section>

        <section className="card flex items-center gap-3 rounded-[22px] px-4 py-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-ink-900">
            <Wallet size={20} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-ink-500">Your wallet balance is safe</span>
            <span className="block text-[20px] font-bold tabular-nums text-ink-900">{balance === null ? "…" : formatNaira(balance)}</span>
          </span>
        </section>
        <p className="px-2 text-center text-[13px] leading-relaxed text-ink-500">
          Your money stays in your wallet, ready to use when we&apos;re back. Any order still in progress will finish or be refunded to your wallet automatically.
        </p>

        <div className="mt-2 grid grid-cols-2 gap-2.5">
          <a
            href={`mailto:${BUSINESS.supportEmail}?subject=${encodeURIComponent("EscriptPay question")}`}
            className="card focus-ring press flex h-12 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-ink-900"
          >
            <Mail size={17} aria-hidden="true" /> Contact us
          </a>
          <button type="button" onClick={logout} disabled={busy} className="card focus-ring press flex h-12 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-red-600 disabled:opacity-60">
            <LogOut size={17} aria-hidden="true" /> {busy ? "Logging out…" : "Log out"}
          </button>
        </div>
      </div>
    </div>
  );
}
