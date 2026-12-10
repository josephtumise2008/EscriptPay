"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { describePlan, durationOf } from "@/components/PlanList";
import { useAutoNetwork } from "@/components/NumberPicker";
import { NumberCard, PayPanel, SendingScreen, NETWORK_LIST, makeReference, screenClass } from "@/components/BuyParts";
import { validateNigerianPhone } from "@/lib/validators";
import { createDataTransaction, getPlans, getPlanById, errorMessage } from "@/lib/api";
import { continueAfterOrder } from "@/lib/checkout";
import { readCache, writeCache } from "@/lib/cache";
import { formatNaira } from "@/lib/format";
import { useWallet } from "@/lib/wallet-context";

// Buy Data, one phone screen (2026 design). Always paid from the wallet.

const FILTERS = [
  { id: "all", label: "All" },
  { id: "sme", label: "SME", test: (p) => describePlan(p).type === "SME" },
  { id: "daily", label: "Daily", test: (p) => durationOf(p) === "daily" },
  { id: "weekly", label: "Weekly", test: (p) => durationOf(p) === "weekly" },
  { id: "monthly", label: "Monthly", test: (p) => durationOf(p) === "monthly" },
  { id: "long", label: "2 months+", test: (p) => durationOf(p) === "long" },
];

export default function BuyDataScreen({ initialNetwork = "", initialPlanId = "", initialPhone = "" }) {
  const router = useRouter();
  const { applyBalance, refresh: refreshWallet } = useWallet();

  const [network, setNetwork] = useState(NETWORK_LIST.includes(initialNetwork) ? initialNetwork : "MTN");
  const [phone, setPhone] = useState(initialPhone.replace(/[^\d+]/g, "").slice(0, 14));
  const [phoneError, setPhoneError] = useState("");
  const [plans, setPlans] = useState(null);
  const [plansError, setPlansError] = useState(false);
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const clientRef = useRef(null);

  const applyNetwork = (n) => {
    setNetwork(n);
    setSelected((p) => (p && p.network !== n ? null : p));
  };
  const { chooseManually, pickNumber } = useAutoNetwork(phone, applyNetwork);

  useEffect(() => {
    const onShow = (e) => e.persisted && setProcessing(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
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

  const buy = async () => {
    if (!selected || processing) return;
    const check = validateNigerianPhone(phone);
    if (!check.valid) {
      setPhoneError(check.message);
      document.getElementById("recipient-phone")?.focus();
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
        payWith: "wallet",
      });
      clientRef.current = null;
      if (data.wallet) applyBalance(data.wallet.balance);
      await continueAfterOrder(router, data, "data");
    } catch (error) {
      clientRef.current = null;
      setSubmitError(errorMessage(error, "Purchase could not be completed. Please try again."));
      setProcessing(false);
      refreshWallet();
    }
  };

  const title = selected ? describePlan(selected).title : "";

  return (
    <div className={screenClass}>
      <h1 className="sr-only">Buy data</h1>

      <NumberCard
        inputId="recipient-phone"
        phone={phone}
        onPhone={setNumber}
        network={network}
        onChooseNetwork={chooseManually}
        onPickNumber={pickNumber}
        error={phoneError}
      />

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

      {/* Plans: five rows fill the space; more plans scroll inside this box */}
      <section
        aria-label={`${network} data plans`}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none] lg:min-h-[420px] [&::-webkit-scrollbar]:hidden"
      >
        {plans === null && !plansError && (
          <ul className="grid h-full grid-cols-3 gap-2 [grid-auto-rows:calc((100%-32px)/5)]" aria-hidden="true">
            {Array.from({ length: 15 }).map((_, i) => (
              <li key={i} className="animate-pulse rounded-[16px] bg-white" />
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
        {plans !== null && !shown.length && <p className="pt-10 text-center text-sm text-ink-500">No {network} plans here yet. Try another type.</p>}
        {shown.length > 0 && (
          <ul className="grid h-full grid-cols-3 gap-2 [grid-auto-rows:calc((100%-32px)/5)]">
            {shown.map((plan) => {
              const info = describePlan(plan);
              const on = selected?._id === plan._id;
              return (
                <li key={plan._id} className="min-h-[60px]">
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(plan);
                      setSubmitError("");
                    }}
                    aria-pressed={on}
                    aria-label={`${info.title}, ${info.detail}, ${formatNaira(plan.price)}`}
                    className={`focus-ring press relative flex h-full w-full flex-col justify-between rounded-[16px] border-[1.5px] px-2.5 pb-2 pt-2 text-left ${
                      on ? "border-[#4f46e5] bg-[#ede9fe] dark:border-[#a5b4fc] dark:bg-[#1e1b3a]" : "border-transparent bg-white"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[16px] font-semibold leading-tight text-ink-900">{info.title}</span>
                      <span className="block truncate text-[11px] text-ink-900/70">{info.detail}</span>
                    </span>
                    <span className="text-[13px] font-semibold tabular-nums text-ink-900">{formatNaira(plan.price)}</span>
                    {info.type === "SME" && (
                      <span className="absolute right-1.5 top-1.5 rounded-full bg-slate-100 px-1.5 text-[9px] font-bold leading-4 text-ink-900">SME</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {processing && selected && (
        <SendingScreen title="Sending your data…" what={title} network={network} to={phone} amount={formatNaira(selected.price)} />
      )}

      <PayPanel
        amount={selected ? selected.price : NaN}
        buyLabel={selected ? `Buy ${title} for ${formatNaira(selected.price)}` : ""}
        idleLabel="Pick a plan"
        processing={processing}
        error={submitError}
        onBuy={buy}
      />
    </div>
  );
}
