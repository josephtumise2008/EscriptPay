"use client";

import Link from "next/link";
import { Wallet, History, Gift, Settings, CircleHelp, BarChart3, LogOut, ChevronRight } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useLogout, LogoutErrorToast } from "@/hooks/useLogout";
import InstallApp from "@/components/InstallApp";
import { BUSINESS } from "@/lib/data";

// Account tab: everything the old avatar dropdown had, as plain rows.
const row = "focus-ring flex w-full items-center gap-3 px-4 py-3.5 text-[15px] font-medium text-ink-800 hover:bg-slate-50";
const iconBox = "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0e7490] dark:text-[#67e8f9]";

export default function AccountMenu() {
  const { user } = useAuth();
  const { logout, busy, error } = useLogout();
  if (!user) return null;

  const items = [
    { href: "/wallet", label: "Wallet", icon: Wallet },
    { href: "/history", label: "Transactions", icon: History },
    { href: "/refer", label: "Invite & earn", icon: Gift },
    { href: "/settings", label: "Settings", icon: Settings },
    ...(user.role === "admin" ? [{ href: "/admin", label: "Business (admin)", icon: BarChart3 }] : []),
  ];

  return (
    <section aria-label="Account" className="card divide-y divide-slate-100 overflow-hidden rounded-3xl p-0">
      {items.map((it) => (
        <Link key={it.href} href={it.href} className={row}>
          <span className={iconBox}>
            <it.icon size={18} aria-hidden="true" />
          </span>
          <span className="flex-1">{it.label}</span>
          <ChevronRight size={17} className="text-ink-400" aria-hidden="true" />
        </Link>
      ))}
      <a href={`mailto:${BUSINESS.supportEmail}?subject=${encodeURIComponent("EscriptPay help")}`} className={row}>
        <span className={iconBox}>
          <CircleHelp size={18} aria-hidden="true" />
        </span>
        <span className="flex-1">Help</span>
        <ChevronRight size={17} className="text-ink-400" aria-hidden="true" />
      </a>
      <InstallApp variant="row" rowClass={row} iconBox={iconBox} />
      <button type="button" onClick={logout} disabled={busy} className={`${row} font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60`}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
          <LogOut size={18} aria-hidden="true" />
        </span>
        <span className="flex-1 text-left">{busy ? "Logging out…" : "Log out"}</span>
      </button>
      <LogoutErrorToast message={error} />
    </section>
  );
}
