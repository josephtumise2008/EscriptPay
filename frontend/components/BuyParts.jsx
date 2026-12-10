"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Contact, Wallet, Plus, AlertCircle, Loader2, X, Check, Send } from "lucide-react";
import NetworkBadge, { NETWORKS } from "@/components/NetworkBadge";
import { getNumbers } from "@/lib/api";
import { formatNaira } from "@/lib/format";
import { toLocalNumber } from "@/lib/networks";
import { useWallet } from "@/lib/wallet-context";
import { useAuth } from "@/lib/auth-context";
import { MASKED } from "@/components/WalletBalance";

// Shared pieces of the Buy Data and Buy Airtime screens (2026 design).

export const NETWORK_LIST = Object.keys(NETWORKS);

export const makeReference = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `ref_${Date.now()}_${Math.random().toString(36).slice(2)}`;

// Screen frame: fills the phone between the header and the bottom edge.
export const screenClass =
  "-mt-2 flex h-[calc(100dvh-var(--top-inset)-3.5rem-0.75rem)] flex-col gap-2.5 lg:mt-0 lg:h-auto lg:max-w-2xl lg:gap-3.5";

function NetworkSheet({ value, onPick, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/50 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose network"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-base font-semibold text-ink-900">Choose network</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="focus-ring flex h-9 w-9 items-center justify-center rounded-full text-ink-500 hover:bg-slate-100">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <ul className="space-y-1">
          {NETWORK_LIST.map((n) => (
            <li key={n}>
              <button
                type="button"
                onClick={() => onPick(n)}
                className="focus-ring press flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left hover:bg-slate-100"
              >
                <NetworkBadge network={n} size={36} />
                <span className="flex-1 text-[15px] font-semibold text-ink-900">{n}</span>
                {value === n && <Check size={18} className="text-ink-900" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// Number card: network picker, the number, contacts, and quick picks.
export function NumberCard({ inputId, phone, onPhone, network, onChooseNetwork, onPickNumber, error }) {
  const { user } = useAuth();
  const [people, setPeople] = useState([]);
  const [sheet, setSheet] = useState(false);
  const [canPickContact, setCanPickContact] = useState(false);

  useEffect(() => {
    setCanPickContact(typeof navigator !== "undefined" && "contacts" in navigator && "select" in (navigator.contacts || {}));
    let active = true;
    getNumbers()
      .then(({ saved }) => active && setPeople(saved || []))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const myPhone = user?.phone || "";
  const picks = useMemo(() => {
    const list = [];
    if (myPhone) list.push({ label: "My line", phone: toLocalNumber(myPhone), network: "" });
    for (const n of people) {
      const local = toLocalNumber(n.phone);
      if (!list.some((p) => p.phone === local)) list.push({ label: n.label || "Saved", phone: local, network: n.network });
    }
    return list.slice(0, 3);
  }, [people, myPhone]);

  const pickContact = async () => {
    try {
      const [c] = await navigator.contacts.select(["tel"], { multiple: false });
      if (c?.tel?.[0]) onPhone(toLocalNumber(c.tel[0]));
    } catch {
      // cancelled
    }
  };

  const local = toLocalNumber(phone);

  return (
    <section aria-label="Phone number" className="card shrink-0 rounded-[22px] px-3.5 pb-3 pt-3">
      <label htmlFor={inputId} className="text-[13px] text-ink-500">
        Phone number
      </label>
      <div className="mt-1.5 flex items-center gap-2.5 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setSheet(true)}
          aria-label={`Network: ${network}. Change network`}
          className="focus-ring press flex h-9 shrink-0 items-center gap-1 rounded-full bg-slate-100 py-0.5 pl-[3px] pr-1.5"
        >
          <NetworkBadge network={network} size={30} />
          <ChevronDown size={15} strokeWidth={2.4} className="text-ink-900" aria-hidden="true" />
        </button>
        <input
          id={inputId}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0803 456 7891"
          value={phone}
          onChange={(e) => onPhone(e.target.value)}
          aria-invalid={error ? "true" : "false"}
          className="min-w-0 flex-1 bg-transparent text-[22px] font-semibold tracking-[0.01em] text-ink-900 tabular-nums outline-none placeholder:text-ink-300"
        />
        {canPickContact && (
          <button type="button" onClick={pickContact} aria-label="Pick from contacts" className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-900">
            <Contact size={22} strokeWidth={1.7} aria-hidden="true" />
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-500">
          <AlertCircle size={13} aria-hidden="true" />
          {error}
        </p>
      )}
      {picks.length > 0 && (
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          {picks.map((p) => {
            const on = p.phone === local;
            return (
              <button
                key={p.phone}
                type="button"
                onClick={() => {
                  onPhone(p.phone);
                  onPickNumber(p.phone, p.network);
                }}
                aria-pressed={on}
                className={`focus-ring press flex h-10 min-w-0 flex-col justify-center rounded-xl border-[1.5px] px-2.5 text-left ${
                  on ? "border-[#4f46e5] bg-[#ede9fe] dark:border-[#a5b4fc] dark:bg-[#1e1b3a]" : "border-transparent bg-slate-100"
                }`}
              >
                <span className="truncate text-[12.5px] font-semibold text-ink-900">{p.label}</span>
                <span className="text-[11px] tabular-nums text-ink-500">•• {p.phone.slice(-4)}</span>
              </button>
            );
          })}
        </div>
      )}
      {sheet && (
        <NetworkSheet
          value={network}
          onClose={() => setSheet(false)}
          onPick={(n) => {
            onChooseNetwork(n);
            setSheet(false);
          }}
        />
      )}
    </section>
  );
}

// Pay panel: always from the wallet. "Add money" is always one tap away; when
// the balance is too low the main button goes to Add money instead of buying.
export function PayPanel({ amount, buyLabel, idleLabel, processing, error, onBuy }) {
  const router = useRouter();
  const { balance, hidden } = useWallet();
  const money = (n) => (hidden ? MASKED : formatNaira(n));
  const hasAmount = Number.isFinite(amount) && amount > 0;
  const short = hasAmount && balance !== null && balance < amount;

  return (
    <footer className="-mx-3 shrink-0 rounded-t-[24px] bg-white px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_30px_-18px_rgb(0_0_0/0.35)] lg:mx-0 lg:rounded-[24px] lg:pb-3">
      <div className="flex items-center gap-2.5 px-1">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-ink-900">
          <Wallet size={18} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold text-ink-900">Paying from wallet</span>
          <span className={`block truncate text-[12px] tabular-nums ${short ? "font-medium text-red-500" : "text-ink-500"}`}>
            {balance === null
              ? "Loading balance…"
              : short
                ? `Balance ${money(balance)} · short by ${money(amount - balance)}`
                : `Balance ${money(balance)}`}
          </span>
        </span>
        <Link href="/wallet?fund=1" className="focus-ring press inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3.5 text-[13px] font-semibold text-ink-900">
          <Plus size={14} strokeWidth={2.6} aria-hidden="true" />
          Add money
        </Link>
      </div>

      {error && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 px-1 text-[12.5px] font-medium text-red-500">
          <AlertCircle size={14} className="mt-px shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={() => (short ? router.push("/wallet?fund=1") : onBuy())}
        disabled={!hasAmount || processing || balance === null}
        className="ep-gradient focus-ring press mt-2.5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-bold text-[#ffffff] shadow-[0_14px_30px_-14px_rgb(99_102_241/0.6)] disabled:opacity-50"
      >
        {processing && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
        {processing ? "Processing…" : !hasAmount ? idleLabel : short ? "Add money to continue" : buyLabel}
      </button>
    </footer>
  );
}

// Shown the moment Buy is tapped, while the network delivers (wallet orders
// wait for the network's answer before the order page opens).
export function SendingScreen({ title, what, network, to, amount, badge = null }) {
  return (
    <div role="status" aria-live="polite" className="app-skin fixed inset-0 z-50 flex flex-col gap-3 bg-slate-50 px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(var(--top-inset)+4.5rem)]">
      <section className="card mx-auto flex w-full max-w-xl flex-col items-center gap-4 rounded-[26px] px-[18px] pb-7 pt-9 text-center">
        <div className="relative flex h-[120px] w-[120px] items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 animate-spin rounded-full motion-reduce:animate-none"
            style={{
              animationDuration: "1.1s",
              background: "conic-gradient(from 0deg, transparent 0 25%, #6366f1 60%, #22d3ee 100%)",
              WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px))",
              mask: "radial-gradient(farthest-side, transparent calc(100% - 6px), #000 calc(100% - 5px))",
            }}
          />
          <span className="flex h-[92px] w-[92px] items-center justify-center rounded-full bg-[#ede9fe] text-[#4f46e5] dark:bg-[#1e1b3a] dark:text-[#a5b4fc]">
            <Send size={40} strokeWidth={2.2} aria-hidden="true" />
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-[24px] font-bold tracking-[-0.01em] text-ink-900">{title}</p>
          <p className="mx-auto max-w-[300px] text-[15px] leading-relaxed text-ink-500">This usually takes a few seconds. Please don&apos;t close the app.</p>
        </div>
        <div className="mt-2 grid w-full grid-cols-3 gap-1.5" aria-hidden="true">
          {[["Paid", "done"], [`Sent to ${network}`, "now"], ["Delivered", "todo"]].map(([label, st]) => (
            <div key={label} className="flex flex-col items-center gap-1.5">
              <span className={`h-1 w-full rounded-full ${st === "done" ? "bg-[#6366f1]" : st === "now" ? "bg-[#c7d2fe] dark:bg-[#3b3970]" : "bg-slate-200"}`} />
              <span className={`text-[12px] ${st === "todo" ? "font-medium text-ink-500" : "font-semibold text-ink-900"}`}>{label}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="card mx-auto w-full max-w-xl rounded-[22px] px-4 py-1.5">
        <div className="flex items-center gap-3 border-b border-slate-200 py-4">
          {badge || <NetworkBadge network={network} size={42} />}
          <span className="min-w-0 flex-1 truncate text-[16px] font-semibold text-ink-900">{what}</span>
          <span className="text-[18px] font-bold tabular-nums text-ink-900">{amount}</span>
        </div>
        <div className="flex justify-between gap-3 py-3.5 text-[14px]">
          <span className="text-ink-500">To</span>
          <span className="font-semibold tabular-nums text-ink-900">{to}</span>
        </div>
      </section>
    </div>
  );
}
