"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Gift,
  Wifi,
  Phone,
  Tv,
  Zap,
  GraduationCap,
  UserPlus,
  Bookmark,
  Trophy,
  ReceiptText,
  CircleHelp,
  Wallet,
  ChevronRight,
} from "lucide-react";
import { HideBalanceButton } from "@/components/WalletBalance";
import { useWallet } from "@/lib/wallet-context";
import { getPlans } from "@/lib/api";
import { readCache, writeCache } from "@/lib/cache";
import { formatNaira } from "@/lib/format";
import { describePlan } from "@/components/PlanList";
import InstallApp from "@/components/InstallApp";
import GiftBoxCard from "@/components/GiftBox";
import TopUpPeople from "@/components/TopUpPeople";

const MAIN = [
  { href: "/buy-data", label: "Data", icon: Wifi },
  { href: "/buy-airtime", label: "Airtime", icon: Phone },
  { href: "/cable-tv", label: "TV", icon: Tv },
  { href: "/electricity", label: "Electricity", icon: Zap },
];

const MORE = [
  { href: "/exam-pins", label: "Exam PINs", icon: GraduationCap },
  { href: "#gift", label: "Gift box", icon: Gift, tag: "New" },
  { href: "/refer", label: "Invite", icon: UserPlus },
  { href: "#people", label: "Saved", icon: Bookmark },
  { label: "Betting", icon: Trophy, tag: "Soon" },
  { href: "/history", label: "Orders", icon: ReceiptText },
  { href: "/#contact", label: "Help", icon: CircleHelp },
  { href: "/wallet", label: "Wallet", icon: Wallet },
];

// ₦ 12,450 .00 — naira big, symbol and kobo smaller (banking-app style).
function Balance() {
  const { balance, hidden } = useWallet();
  if (balance === null) {
    return <span aria-label="Loading balance" className="mt-1 inline-block h-8 w-40 animate-pulse rounded-lg bg-[#ffffff]/25" />;
  }
  if (hidden) {
    return (
      <span aria-label="Balance hidden" className="flex items-center gap-2 leading-none">
        <span className="text-xl font-semibold opacity-90">₦</span>
        <span aria-hidden="true" className="flex gap-1.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="h-2.5 w-2.5 rounded-full bg-[#ffffff]" />
          ))}
        </span>
      </span>
    );
  }
  const [naira, kobo] = Number(balance || 0)
    .toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .split(".");
  return (
    <span className="flex items-baseline gap-[3px] font-semibold leading-none tracking-[-0.005em] tabular-nums" aria-label={`₦${naira}.${kobo}`}>
      <span className="text-xl opacity-90">₦</span>
      <span className="text-[32px]">{naira}</span>
      <span className="text-lg opacity-80">.{kobo}</span>
    </span>
  );
}

// Cheapest 1GB bundle across networks, from the live plan list.
function useCheapest1GB() {
  const [price, setPrice] = useState(null);
  useEffect(() => {
    const pick = (plans) => {
      const prices = (plans || [])
        .filter((p) => /^1\s?GB\b/i.test(describePlan(p).title) && !/night/i.test(p.name))
        .map((p) => Number(p.price))
        .filter((n) => n > 0);
      if (prices.length) setPrice(Math.min(...prices));
    };
    const cached = readCache("plans", { persist: true, maxAgeMs: 7 * 864e5 });
    if (cached) pick(cached);
    let active = true;
    getPlans()
      .then((plans) => {
        if (!active) return;
        writeCache("plans", plans, { persist: true });
        pick(plans);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  return price;
}

const accent = "text-[#0e7490] dark:text-[#67e8f9]";

export default function DashboardPage() {
  const cheapest = useCheapest1GB();

  return (
    <div className="mx-auto max-w-2xl space-y-3.5">
      <h1 className="sr-only">Home</h1>

      {/* Wallet */}
      <section
        aria-label="Wallet"
        className="ep-gradient relative overflow-hidden rounded-[28px] p-5 text-[#ffffff] shadow-[0_14px_34px_-14px_rgb(99_102_241/0.6)]"
      >
        <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" className="pointer-events-none absolute -right-16 -top-12 h-56 w-56 opacity-[0.12]">
          <path
            d="M32 14l-13.4 13.4a3.4 3.4 0 004.8 4.8L36.8 18.8a6.6 6.6 0 00-9.3-9.3L13.6 24a9.6 9.6 0 0013.6 13.6"
            stroke="#ffffff"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-sm text-[#ffffff]/90">
              Wallet balance
              <HideBalanceButton className="h-7 w-7 text-[#ffffff]/90 hover:bg-[#ffffff]/15" size={16} />
            </p>
            <div className="mt-1.5">
              <Balance />
            </div>
            <Link href="/wallet" className="focus-ring mt-2.5 inline-flex items-center gap-0.5 rounded-md text-[13px] text-[#ffffff]/85 hover:text-[#ffffff]">
              View wallet
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <Link
            href="/wallet?fund=1"
            className="focus-ring press inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#ffffff] px-4 text-sm font-bold text-[#4338ca] hover:bg-[#f5f3ff]"
          >
            <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
            Add money
          </Link>
        </div>
        <a
          href="#gift"
          className="focus-ring press relative mt-4 flex h-[52px] items-center gap-2.5 rounded-[18px] bg-[#ffffff]/[0.16] pl-3.5 pr-2 hover:bg-[#ffffff]/[0.22]"
        >
          <Gift size={21} strokeWidth={1.8} aria-hidden="true" />
          <span className="flex-1 text-sm">Daily gift box</span>
          <span className="inline-flex h-9 items-center rounded-full bg-[#ffffff] px-3.5 text-[13px] font-bold text-[#4338ca]">
            Open today&apos;s gift
          </span>
        </a>
      </section>

      <InstallApp variant="banner" />

      <div id="people" className="scroll-mt-24">
        <TopUpPeople />
      </div>

      {/* Main buys */}
      <nav aria-label="Buy" className="card grid grid-cols-4 gap-2 rounded-3xl px-2 pb-4 pt-[18px]">
        {MAIN.map((m) => (
          <Link key={m.href} href={m.href} className="focus-ring press flex flex-col items-center gap-2.5 rounded-2xl text-sm font-medium text-ink-900">
            <span className="ep-gradient flex h-[60px] w-[60px] items-center justify-center rounded-full text-[#ffffff] shadow-[0_8px_20px_-10px_rgb(99_102_241/0.7)]">
              <m.icon size={27} aria-hidden="true" />
            </span>
            {m.label}
          </Link>
        ))}
      </nav>

      {/* Other services */}
      <nav aria-label="More services" className="card grid grid-cols-4 gap-x-2 gap-y-5 rounded-3xl px-2 py-[18px]">
        {MORE.map((s) => {
          const body = (
            <>
              <span className="relative flex h-8 items-center">
                <s.icon size={28} strokeWidth={1.5} className={accent} aria-hidden="true" />
                {s.tag && (
                  <span className="ep-gradient absolute -top-2 left-5 rounded-full px-1.5 py-px text-[9.5px] font-bold text-[#ffffff]">{s.tag}</span>
                )}
              </span>
              {s.label}
            </>
          );
          const cls = "flex flex-col items-center gap-2 rounded-2xl text-[13px] text-ink-800";
          return s.href ? (
            s.href.startsWith("#") ? (
              <a key={s.label} href={s.href} className={`focus-ring press ${cls}`}>{body}</a>
            ) : (
              <Link key={s.label} href={s.href} className={`focus-ring press ${cls}`}>{body}</Link>
            )
          ) : (
            <span key={s.label} className={`${cls} opacity-60`} aria-label={`${s.label}, coming soon`}>{body}</span>
          );
        })}
      </nav>

      {/* Invite */}
      <Link
        href="/refer"
        className="focus-ring press flex items-center gap-3.5 rounded-3xl bg-[linear-gradient(120deg,#ede9fe,#cffafe)] p-[18px] dark:bg-[linear-gradient(120deg,#221a45,#0c2a33)]"
      >
        <span className="flex flex-1 flex-col gap-1">
          <span className="text-lg font-bold leading-snug tracking-[-0.01em] text-ink-900">
            Invite friends, earn <span className={accent}>₦100</span> each
          </span>
          <span className="text-[13.5px] text-ink-500">Paid to your wallet when they add ₦500 or more.</span>
        </span>
        <span className="ep-gradient inline-flex h-10 items-center rounded-full px-[18px] text-sm font-bold text-[#ffffff]">Invite</span>
      </Link>

      {/* Today */}
      <section aria-labelledby="today-heading" className="space-y-3 pt-1.5">
        <h2 id="today-heading" className="px-1 text-lg font-semibold text-ink-900">Today on EscriptPay</h2>
        <div className="grid grid-cols-2 gap-3">
          <Link href="/history" className="card focus-ring press flex min-h-[176px] flex-col justify-between rounded-3xl p-4">
            <span className="flex flex-col gap-1.5">
              <span className="text-[17px] font-bold leading-snug text-ink-900">Order not arrived?</span>
              <span className="text-[13.5px] leading-snug text-ink-500">Tell us which one and we&apos;ll sort it out for you.</span>
            </span>
            <span className="ep-gradient inline-flex h-[38px] items-center self-start rounded-full px-5 text-sm font-bold text-[#ffffff]">Get help</span>
          </Link>
          <Link href="/buy-data" className="card focus-ring press flex min-h-[176px] flex-col justify-between rounded-3xl p-4">
            <span className="flex flex-col gap-1.5">
              <span className="text-[17px] font-bold leading-snug text-ink-900">Cheapest data</span>
              <span className="text-[13.5px] leading-snug text-ink-500">
                {cheapest ? (
                  <>
                    1GB from <span className={`font-semibold ${accent}`}>{formatNaira(cheapest)}</span>. Every network.
                  </>
                ) : (
                  "Bundles for MTN, Airtel, Glo and 9mobile."
                )}
              </span>
            </span>
            <span className="inline-flex h-[38px] items-center self-start rounded-full bg-ink-900 px-5 text-sm font-bold text-white">Buy</span>
          </Link>
        </div>
      </section>

      <div id="gift" className="scroll-mt-24 pt-1.5">
        <GiftBoxCard />
      </div>
    </div>
  );
}
