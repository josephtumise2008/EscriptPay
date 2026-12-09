"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Contact, Wallet, CreditCard, AlertCircle, Loader2, X, Check, RefreshCw } from "lucide-react";
import NetworkBadge, { NETWORKS } from "@/components/NetworkBadge";
import { describePlan, durationOf } from "@/components/PlanList";
import { usePayWith } from "@/components/PaymentMethodPicker";
import { useAutoNetwork } from "@/components/NumberPicker";
import { validateNigerianPhone } from "@/lib/validators";
import { createDataTransaction, getPlans, getPlanById, getNumbers, getAppConfig, errorMessage } from "@/lib/api";
import { continueAfterOrder } from "@/lib/checkout";
import { readCache, writeCache } from "@/lib/cache";
import { formatNaira } from "@/lib/format";
import { toLocalNumber } from "@/lib/networks";
import { useWallet } from "@/lib/wallet-context";
import { useAuth } from "@/lib/auth-context";
import { MASKED } from "@/components/WalletBalance";

// Buy Data, one phone screen (2026 design): number card, plan types, a grid of
// plan tiles (the only part that scrolls), and the pay panel at the bottom.

const NETWORK_LIST = Object.keys(NETWORKS);

const FILTERS = [
  { id: "all", label: "All" },
  { id: "sme", label: "SME", test: (p) => describePlan(p).type === "SME" },
  { id: "daily", label: "Daily", test: (p) => durationOf(p) === "daily" },
  { id: "weekly", label: "Weekly", test: (p) => durationOf(p) === "weekly" },
  { id: "monthly", label: "Monthly", test: (p) => durationOf(p) === "monthly" },
  { id: "long", label: "2 months+", test: (p) => durationOf(p) === "long" },
];

const makeReference = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `ref_${Date.now()}_${Math.random().toString(36).slice(2)}`;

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

export default function BuyDataScreen({ initialNetwork = "", initialPlanId = "", initialPhone = "" }) {
  const router = useRouter();
  const { user } = useAuth();
  const { balance, hidden, applyBalance, refresh: refreshWallet } = useWallet();

  const [network, setNetwork] = useState(NETWORK_LIST.includes(initialNetwork) ? initialNetwork : "MTN");
  const [phone, setPhone] = useState(initialPhone.replace(/[^\d+]/g, "").slice(0, 14));
  const [phoneError, setPhoneError] = useState("");
  const [plans, setPlans] = useState(null);
  const [plansError, setPlansError] = useState(false);
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [people, setPeople] = useState([]);
  const [sheet, setSheet] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [provider, setProvider] = useState(null);
  const [canPickContact, setCanPickContact] = useState(false);
  const clientRef = useRef(null);
  const pay = usePayWith(selected ? selected.price : NaN);

  const applyNetwork = (n) => {
    setNetwork(n);
    setSelected((p) => (p && p.network !== n ? null : p));
  };
  const { chooseManually, pickNumber } = useAutoNetwork(phone, applyNetwork);

  // Back from Paystack via the browser can restore a "processing" button.
  useEffect(() => {
    const onShow = (e) => e.persisted && setProcessing(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  useEffect(() => {
    setCanPickContact(typeof navigator !== "undefined" && "contacts" in navigator && "select" in (navigator.contacts || {}));
    getAppConfig()
      .then((c) => setProvider(c?.paymentProvider || "test"))
      .catch(() => setProvider("test"));
  }, []);

  // Opened from "Top up your people": keep the network the number was saved with.
  useEffect(() => {
    if (initialPhone && NETWORK_LIST.includes(initialNetwork)) pickNumber(initialPhone, initialNetwork);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "Buy again" (?plan=<id>): load that plan and its network.
  useEffect(() => {
    if (!initialPlanId) return undefined;
    let active = true;
    getPlanById(initialPlanId)
      .then((plan) => {
        if (active && plan) {
          setNetwork(plan.network);
          setSelected(plan);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialPlanId]);

  const loadPlans = () => {
    setPlansError(false);
    const cached = readCache("plans", { persist: true, maxAgeMs: 7 * 864e5 });
    if (cached && cached.length) setPlans(cached);
    getPlans()
      .then((rows) => {
        setPlans(rows);
        writeCache("plans", rows, { persist: true });
      })
      .catch(() => {
        if (!cached) setPlansError(true);
      });
  };
  useEffect(loadPlans, []);

  // Quick picks: the customer's own line, then saved people.
  useEffect(() => {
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
      if (!list.some((p) => p.phone === toLocalNumber(n.phone))) list.push({ label: n.label || "Saved", phone: toLocalNumber(n.phone), network: n.network });
    }
    return list.slice(0, 3);
  }, [people, myPhone]);

  const networkPlans = useMemo(
    () => (plans || []).filter((p) => p.network?.toLowerCase() === network.toLowerCase()).sort((a, b) => a.price - b.price),
    [plans, network]
  );
  const filters = FILTERS.filter((f) => !f.test || networkPlans.some(f.test)).slice(0, 5);
  const active = filters.find((f) => f.id === filter) || filters[0];
  const shown = active?.test ? networkPlans.filter(active.test) : networkPlans;

  const setNumber = (value) => {
    setPhone(value.replace(/[^\d+]/g, "").slice(0, 14));
    setPhoneError("");
    setSubmitError("");
  };

  const pickContact = async () => {
    try {
      const [c] = await navigator.contacts.select(["tel"], { multiple: false });
      const tel = c?.tel?.[0];
      if (tel) setNumber(toLocalNumber(tel));
    } catch {
      // cancelled
    }
  };

  const buy = async () => {
    if (!selected || processing) return;
    const check = validateNigerianPhone(phone);
    if (!check.valid) {
      setPhoneError(check.message);
      document.getElementById("recipient-phone")?.focus();
      return;
    }
    if (pay.value === "wallet" && !pay.enough) {
      setSubmitError("Your wallet balance is too low for this plan.");
      return;
    }
    setSubmitError("");
    if (!clientRef.current) clientRef.current = makeReference();
    setProcessing(true);
    try {
      // Only the plan ID and phone go up; the server reads price and plan itself.
      const data = await createDataTransaction({
        planId: selected._id,
        phone: phone.trim(),
        clientReference: clientRef.current,
        payWith: pay.value,
      });
      clientRef.current = null;
      if (data.wallet) applyBalance(data.wallet.balance);
      await continueAfterOrder(router, data, "data");
    } catch (error) {
      clientRef.current = null;
      setSubmitError(errorMessage(error, "Purchase could not be completed. Please try again."));
      setProcessing(false);
      if (pay.value === "wallet") refreshWallet();
    }
  };

  const local = toLocalNumber(phone);
  const cardLabel = provider === "paystack" ? "Card, transfer or USSD" : "Pay directly";
  const money = (n) => (hidden ? MASKED : formatNaira(n));
  const title = selected ? describePlan(selected).title : "";

  return (
    <div className="-mt-2 flex h-[calc(100dvh-var(--top-inset)-3.5rem-0.75rem)] flex-col gap-2.5 lg:mt-0 lg:h-auto lg:max-w-2xl lg:gap-3.5">
      <h1 className="sr-only">Buy data</h1>

      {/* Number */}
      <section aria-label="Phone number" className="card shrink-0 rounded-[22px] px-3.5 pb-3 pt-3">
        <label htmlFor="recipient-phone" className="text-[13px] text-ink-500">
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
            id="recipient-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0803 456 7891"
            value={phone}
            onChange={(e) => setNumber(e.target.value)}
            aria-invalid={phoneError ? "true" : "false"}
            className="min-w-0 flex-1 bg-transparent text-[22px] font-semibold tracking-[0.01em] text-ink-900 tabular-nums outline-none placeholder:text-ink-300"
          />
          {canPickContact && (
            <button type="button" onClick={pickContact} aria-label="Pick from contacts" className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-900">
              <Contact size={22} strokeWidth={1.7} aria-hidden="true" />
            </button>
          )}
        </div>
        {phoneError && (
          <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-500">
            <AlertCircle size={13} aria-hidden="true" />
            {phoneError}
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
                    setNumber(p.phone);
                    pickNumber(p.phone, p.network);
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
      </section>

      {/* Plan types */}
      {filters.length > 1 && (
        <nav aria-label="Plan types" className="grid shrink-0 gap-1.5" style={{ gridTemplateColumns: `repeat(${filters.length}, minmax(0, 1fr))` }}>
          {filters.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={active?.id === f.id}
              className={`focus-ring h-[34px] truncate rounded-full px-1 text-[12.5px] ${
                active?.id === f.id ? "bg-ink-900 font-bold text-white" : "bg-white font-medium text-ink-900"
              }`}
            >
              {f.label}
            </button>
          ))}
        </nav>
      )}

      {/* Plans: the only part of the screen that scrolls */}
      <section aria-label={`${network} data plans`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {plans === null && !plansError && (
          <ul className="grid grid-cols-3 gap-2" aria-hidden="true">
            {Array.from({ length: 9 }).map((_, i) => (
              <li key={i} className="h-[84px] animate-pulse rounded-[18px] bg-white" />
            ))}
          </ul>
        )}
        {plansError && (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm text-ink-500">Couldn&apos;t load plans. Check your connection.</p>
            <button type="button" onClick={loadPlans} className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink-900">
              <RefreshCw size={15} aria-hidden="true" />
              Try again
            </button>
          </div>
        )}
        {plans !== null && !shown.length && (
          <p className="pt-10 text-center text-sm text-ink-500">No {network} plans here yet. Try another type.</p>
        )}
        {shown.length > 0 && (
          <ul className="grid grid-cols-3 gap-2">
            {shown.map((plan) => {
              const info = describePlan(plan);
              const on = selected?._id === plan._id;
              return (
                <li key={plan._id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(plan);
                      setSubmitError("");
                    }}
                    aria-pressed={on}
                    aria-label={`${info.title}, ${info.detail}, ${formatNaira(plan.price)}`}
                    className={`focus-ring press relative flex h-[84px] w-full flex-col justify-between rounded-[18px] border-[1.5px] px-2.5 pb-2 pt-2.5 text-left ${
                      on ? "border-[#4f46e5] bg-[#ede9fe] dark:border-[#a5b4fc] dark:bg-[#1e1b3a]" : "border-transparent bg-white"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[18px] font-semibold leading-tight text-ink-900">{info.title}</span>
                      <span className="block truncate text-[12px] text-ink-900/70">{info.detail}</span>
                    </span>
                    <span className="text-[14px] font-semibold tabular-nums text-ink-900">{formatNaira(plan.price)}</span>
                    {info.type === "SME" && (
                      <span className="absolute right-2 top-2 rounded-full bg-slate-100 px-1.5 text-[9.5px] font-bold leading-4 text-ink-900">SME</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Pay */}
      <footer className="-mx-3 shrink-0 rounded-t-[24px] bg-white px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_30px_-18px_rgb(0_0_0/0.35)] lg:mx-0 lg:rounded-[24px] lg:pb-3">
        <div className="flex items-center gap-2.5 px-1">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-ink-900">
            {pay.value === "wallet" ? <Wallet size={18} aria-hidden="true" /> : <CreditCard size={18} aria-hidden="true" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold text-ink-900">
              {pay.value === "wallet" ? "Pay from wallet" : cardLabel}
            </span>
            <span className="block truncate text-[12px] tabular-nums text-ink-500">
              {balance === null
                ? "Loading balance…"
                : pay.short
                  ? `Wallet short by ${money(selected.price - balance)}`
                  : `Wallet balance ${money(balance)}`}
            </span>
          </span>
          {pay.short ? (
            <Link href="/wallet?fund=1" className="focus-ring press inline-flex h-9 shrink-0 items-center rounded-full bg-slate-100 px-3.5 text-[13px] font-semibold text-ink-900">
              Add money
            </Link>
          ) : (
            selected &&
            pay.enough && (
              <button
                type="button"
                onClick={() => pay.setValue(pay.value === "wallet" ? "card" : "wallet")}
                className="focus-ring press inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3.5 text-[13px] font-semibold text-ink-900"
              >
                {pay.value === "wallet" ? "Use card" : "Use wallet"}
              </button>
            )
          )}
        </div>

        {submitError && (
          <p role="alert" className="mt-2 flex items-start gap-1.5 px-1 text-[12.5px] font-medium text-red-500">
            <AlertCircle size={14} className="mt-px shrink-0" aria-hidden="true" />
            {submitError}
          </p>
        )}

        <button
          type="button"
          onClick={buy}
          disabled={!selected || processing}
          className="ep-gradient focus-ring press mt-2.5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full text-[16px] font-bold text-[#ffffff] shadow-[0_14px_30px_-14px_rgb(99_102_241/0.6)] disabled:opacity-50"
        >
          {processing && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
          {processing ? "Processing…" : selected ? `Buy ${title} for ${formatNaira(selected.price)}` : "Pick a plan"}
        </button>
      </footer>

      {sheet && (
        <NetworkSheet
          value={network}
          onClose={() => setSheet(false)}
          onPick={(n) => {
            chooseManually(n);
            setSheet(false);
          }}
        />
      )}
    </div>
  );
}
