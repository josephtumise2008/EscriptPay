"use client";

import { useEffect, useRef, useState } from "react";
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
  LayoutGrid,
  ChevronRight,
  X,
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
import Poinsettia from "@/components/Poinsettia";
import { isChristmasSeason } from "@/lib/season";
import { BUSINESS } from "@/lib/data";

// Home fits one phone screen (OPay-style): wallet, people, services, one
// swipeable banner. Nothing below the fold.

const MAIN = [
  { href: "/buy-data", label: "Data", icon: Wifi },
  { href: "/buy-airtime", label: "Airtime", icon: Phone },
  { href: "/cable-tv", label: "TV", icon: Tv },
  { href: "/electricity", label: "Electricity", icon: Zap },
];

const MORE = [
  { href: "/exam-pins", label: "Exam PINs", icon: GraduationCap },
  { gift: true, label: "Gift box", icon: Gift, tag: "New" },
  { href: "/refer", label: "Invite", icon: UserPlus },
  { href: "/buy-data", label: "Saved", icon: Bookmark },
  { label: "Betting", icon: Trophy, tag: "Soon" },
  { href: "/history", label: "Orders", icon: ReceiptText },
  { href: `mailto:${BUSINESS.supportEmail}?subject=${encodeURIComponent("EscriptPay help")}`, label: "Help", icon: CircleHelp, external: true },
  { href: "/profile", label: "More", icon: LayoutGrid },
];

const accent = "text-[#0e7490] dark:text-[#67e8f9]";

// ₦ 12,450 .00 — naira big, symbol and kobo smaller (banking-app style).
function Balance() {
  const { balance, hidden } = useWallet();
  if (balance === null) {
    return <span aria-label="Loading balance" className="inline-block h-7 w-36 animate-pulse rounded-lg bg-[#ffffff]/25" />;
  }
  if (hidden) {
    return (
      <span aria-label="Balance hidden" className="flex h-[30px] items-center gap-2 leading-none">
        <span className="text-lg font-semibold opacity-90">₦</span>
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

// "Today on EscriptPay": two small cards, always on screen.
function Today({ cheapest }) {
  const card = "card focus-ring press flex min-w-0 flex-col justify-between gap-2.5 rounded-[22px] p-3.5";
  const sub = "mt-1 block text-[13px] leading-snug text-ink-500";
  return (
    <section aria-labelledby="today-heading" className="flex shrink-0 flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <h2 id="today-heading" className="text-[17px] font-semibold text-ink-900">Today on EscriptPay</h2>
        <Link href="/refer" className="focus-ring rounded text-[13px] text-ink-500">More ›</Link>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Link href="/history" className={card}>
          <span>
            <span className="block text-[16px] font-bold leading-tight text-ink-900">Order not arrived?</span>
            <span className={sub}>We&apos;ll sort it out for you.</span>
          </span>
          <span className="ep-gradient inline-flex h-9 items-center self-start rounded-full px-4 text-[13.5px] font-bold text-[#ffffff]">Get help</span>
        </Link>
        <Link href="/buy-data" className={card}>
          <span>
            <span className="block text-[16px] font-bold leading-tight text-ink-900">Cheapest data</span>
            <span className={sub}>
              {cheapest ? (
                <>
                  1GB from <span className={`font-semibold ${accent}`}>{formatNaira(cheapest)}</span>
                </>
              ) : (
                "All four networks"
              )}
            </span>
          </span>
          <span className="inline-flex h-9 items-center self-start rounded-full bg-ink-900 px-5 text-[13.5px] font-bold text-white">Buy</span>
        </Link>
      </div>
    </section>
  );
}

// Promo slot: swipe, or it moves on by itself every 5 seconds.
function Banners({ onGift, christmas }) {
  const slides = [
    ...(christmas
      ? [
          {
            key: "xmas",
            title: "Merry Christmas from EscriptPay",
            sub: "Thank you for buying with us this year. Season's greetings to you and yours.",
          },
        ]
      : []),
    {
      key: "invite",
      href: "/refer",
      title: (
        <>
          Invite friends, earn <span className={accent}>₦100</span> each
        </>
      ),
      sub: "Paid to your wallet when they add ₦500 or more.",
      cta: "Invite",
    },
    { key: "gift", onClick: onGift, title: "Your daily gift box", sub: "Open it, then buy ₦500+ data today to collect the cashback.", cta: "Open" },
    { key: "bills", href: "/cable-tv", title: "Pay TV & electricity", sub: "DStv, GOtv, StarTimes and power tokens in seconds.", cta: "Pay" },
  ];
  const ref = useRef(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = setInterval(() => {
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % slides.length;
      el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const slideCls =
    "focus-ring flex h-[108px] w-full shrink-0 snap-center items-center gap-3 bg-[linear-gradient(120deg,#ede9fe,#cffafe)] pb-3 pl-4 pr-3.5 pt-2.5 text-left dark:bg-[linear-gradient(120deg,#221a45,#0c2a33)]";
  const body = (sl) => (
    <>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-[17px] font-bold leading-snug tracking-[-0.01em] text-ink-900">{sl.title}</span>
        <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-ink-500">{sl.sub}</span>
      </span>
      <span className="ep-gradient inline-flex h-10 shrink-0 items-center rounded-full px-[18px] text-[14px] font-bold text-[#ffffff]">{sl.cta}</span>
    </>
  );

  return (
    <section aria-label="Offers" className="relative shrink-0">
      <div
        ref={ref}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-[24px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((sl) =>
          sl.key === "xmas" ? (
            <div
              key={sl.key}
              className="relative flex h-[108px] w-full shrink-0 snap-center flex-col justify-center gap-1 overflow-hidden bg-[linear-gradient(135deg,#7f1d1d_0%,#b91c1c_55%,#166534_130%)] pb-3 pl-4 pr-3.5 pt-2.5 text-left text-[#ffffff]"
            >
              <Poinsettia size={120} className="pointer-events-none absolute -bottom-7 -right-4" />
              <Poinsettia size={42} className="pointer-events-none absolute -top-2.5 right-24 rotate-[20deg] opacity-90" />
              <span className="relative max-w-[60%] text-[17px] font-bold leading-snug tracking-[-0.01em]">{sl.title}</span>
              <span className="relative max-w-[60%] text-[12.5px] leading-snug opacity-90">{sl.sub}</span>
            </div>
          ) : sl.href ? (
            <Link key={sl.key} href={sl.href} className={slideCls}>
              {body(sl)}
            </Link>
          ) : (
            <button key={sl.key} type="button" onClick={sl.onClick} className={slideCls}>
              {body(sl)}
            </button>
          )
        )}
      </div>
      <div className="pointer-events-none absolute bottom-2 left-0 right-0 flex justify-center gap-1" aria-hidden="true">
        {slides.map((sl, i) => (
          <span key={sl.key} className={`h-1 rounded-full transition-all ${i === index ? "w-4 bg-[#6366f1]" : "w-1 bg-ink-300"}`} />
        ))}
      </div>
    </section>
  );
}

// Daily gift box opens over the home screen.
function GiftSheet({ onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/50 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Daily gift box"
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <button type="button" onClick={onClose} aria-label="Close" className="focus-ring absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-ink-600">
          <X size={18} aria-hidden="true" />
        </button>
        <GiftBoxCard />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const cheapest = useCheapest1GB();
  const [giftOpen, setGiftOpen] = useState(false);
  const [christmas, setChristmas] = useState(false);
  useEffect(() => setChristmas(isChristmasSeason()), []);

  // The morning notification opens /dashboard?gift=1.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("gift") === "1") setGiftOpen(true);
  }, []);

  // Phones: exactly the space between the header and the tab bar, so the
  // cards stretch down to the bar on tall screens and stay compact on short ones.
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3.5">
      <h1 className="sr-only">Home</h1>

      {/* Wallet */}
      <section
        aria-label="Wallet"
        className="ep-gradient relative shrink-0 overflow-hidden rounded-[28px] p-5 text-[#ffffff] shadow-[0_14px_34px_-14px_rgb(99_102_241/0.6)]"
      >
        {christmas ? (
          <Poinsettia size={150} className="pointer-events-none absolute -right-9 -top-10 rotate-[-12deg] opacity-95 drop-shadow-[0_8px_18px_rgb(0_0_0/0.25)]" />
        ) : (
          <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" className="pointer-events-none absolute -right-14 -top-10 h-48 w-48 opacity-[0.12]">
            <path
              d="M32 14l-13.4 13.4a3.4 3.4 0 004.8 4.8L36.8 18.8a6.6 6.6 0 00-9.3-9.3L13.6 24a9.6 9.6 0 0013.6 13.6"
              stroke="#ffffff"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex h-6 items-center gap-1 text-sm text-[#ffffff]/90">
              Wallet balance
              <HideBalanceButton className="h-6 w-6 text-[#ffffff]/90 hover:bg-[#ffffff]/15" size={15} />
            </p>
            <Link href="/wallet" aria-label="Open wallet" className="focus-ring mt-1 flex items-center gap-1 rounded-lg">
              <Balance />
              <ChevronRight size={17} className="opacity-80" aria-hidden="true" />
            </Link>
          </div>
          <Link
            href="/wallet?fund=1"
            className="focus-ring press inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#ffffff] px-4 text-sm font-bold text-[#4338ca] hover:bg-[#f5f3ff]"
          >
            <Plus size={15} strokeWidth={2.6} aria-hidden="true" />
            Add money
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setGiftOpen(true)}
          className="focus-ring press relative mt-[18px] flex h-[52px] w-full items-center gap-2 rounded-2xl bg-[#ffffff]/[0.16] pl-3 pr-1 text-left hover:bg-[#ffffff]/[0.22]"
        >
          <Gift size={19} strokeWidth={1.8} aria-hidden="true" />
          <span className="flex-1 text-sm">Daily gift box</span>
          <span className="inline-flex h-9 items-center rounded-full bg-[#ffffff] px-3.5 text-[13px] font-bold text-[#4338ca]">
            Open today&apos;s gift
          </span>
        </button>
      </section>

      <div className="hidden lg:block">
        <InstallApp variant="banner" />
      </div>

      <TopUpPeople />

      {/* Main buys */}
      <nav aria-label="Buy" className="card grid shrink-0 grid-cols-4 gap-2 rounded-[26px] px-2 pb-4 pt-[18px]">
        {MAIN.map((m) => (
          <Link key={m.href} href={m.href} className="focus-ring press flex flex-col items-center gap-2.5 rounded-2xl text-[14px] font-medium text-ink-900">
            <span className="ep-gradient flex h-[60px] w-[60px] items-center justify-center rounded-full text-[#ffffff] shadow-[0_8px_18px_-10px_rgb(99_102_241/0.7)]">
              <m.icon size={27} aria-hidden="true" />
            </span>
            {m.label}
          </Link>
        ))}
      </nav>

      {/* Other services */}
      <nav aria-label="More services" className="card grid shrink-0 grid-cols-4 gap-x-2 gap-y-5 rounded-[26px] px-2 py-[18px]">
        {MORE.map((s) => {
          const body = (
            <>
              <span className="relative flex h-8 items-center">
                <s.icon size={29} strokeWidth={1.5} className={accent} aria-hidden="true" />
                {s.tag && (
                  <span className="ep-gradient absolute -top-2 left-4 rounded-full px-1.5 py-px text-[9px] font-bold leading-[13px] text-[#ffffff]">{s.tag}</span>
                )}
              </span>
              {s.label}
            </>
          );
          const cls = "flex flex-col items-center gap-2 rounded-2xl text-[13px] text-ink-800";
          if (s.gift) {
            return (
              <button key={s.label} type="button" onClick={() => setGiftOpen(true)} className={`focus-ring press ${cls}`}>
                {body}
              </button>
            );
          }
          if (!s.href) {
            return (
              <span key={s.label} className={`${cls} opacity-60`} aria-label={`${s.label}, coming soon`}>
                {body}
              </span>
            );
          }
          if (s.external) {
            return (
              <a key={s.label} href={s.href} className={`focus-ring press ${cls}`}>
                {body}
              </a>
            );
          }
          return (
            <Link key={s.label} href={s.href} className={`focus-ring press ${cls}`}>
              {body}
            </Link>
          );
        })}
      </nav>

      <Banners onGift={() => setGiftOpen(true)} christmas={christmas} />

      <Today cheapest={cheapest} />

      {giftOpen && <GiftSheet onClose={() => setGiftOpen(false)} />}
    </div>
  );
}
