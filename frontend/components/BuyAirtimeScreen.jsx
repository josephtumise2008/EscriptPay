"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAutoNetwork } from "@/components/NumberPicker";
import { NumberCard, PayPanel, SendingScreen, NETWORK_LIST, makeReference, screenClass } from "@/components/BuyParts";
import { validateNigerianPhone } from "@/lib/validators";
import { createAirtimeTransaction, errorMessage } from "@/lib/api";
import { continueAfterOrder } from "@/lib/checkout";
import { formatNaira } from "@/lib/format";
import { useWallet } from "@/lib/wallet-context";

// Buy Airtime, one phone screen (2026 design). Always paid from the wallet.

const AMOUNTS = [100, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000, 10000];
const MIN_AMOUNT = 100;
const MAX_AMOUNT = 10000;

export default function BuyAirtimeScreen({ initialNetwork = "", initialAmount = "", initialPhone = "" }) {
  const router = useRouter();
  const { applyBalance, refresh: refreshWallet } = useWallet();

  const start = Number(initialAmount);
  const startValid = Number.isInteger(start) && start >= MIN_AMOUNT && start <= MAX_AMOUNT;
  const [network, setNetwork] = useState(NETWORK_LIST.includes(initialNetwork) ? initialNetwork : "MTN");
  const [phone, setPhone] = useState(initialPhone.replace(/[^\d+]/g, "").slice(0, 14));
  const [phoneError, setPhoneError] = useState("");
  const [amount, setAmount] = useState(startValid && AMOUNTS.includes(start) ? start : null);
  const [custom, setCustom] = useState(startValid && !AMOUNTS.includes(start) ? String(start) : "");
  const [processing, setProcessing] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const clientRef = useRef(null);

  const { chooseManually, pickNumber } = useAutoNetwork(phone, setNetwork);

  useEffect(() => {
    const onShow = (e) => e.persisted && setProcessing(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  useEffect(() => {
    if (initialPhone && NETWORK_LIST.includes(initialNetwork)) pickNumber(initialPhone, initialNetwork);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finalAmount = custom ? Number(custom) : amount;
  const amountValid = Number.isInteger(finalAmount) && finalAmount >= MIN_AMOUNT && finalAmount <= MAX_AMOUNT;
  const customError = custom && !amountValid ? `Enter ${formatNaira(MIN_AMOUNT)} to ${formatNaira(MAX_AMOUNT)}.` : "";

  const setNumber = (value) => {
    setPhone(value.replace(/[^\d+]/g, "").slice(0, 14));
    setPhoneError("");
    setSubmitError("");
  };

  const buy = async () => {
    if (!amountValid || processing) return;
    const check = validateNigerianPhone(phone);
    if (!check.valid) {
      setPhoneError(check.message);
      document.getElementById("airtime-phone")?.focus();
      return;
    }
    setSubmitError("");
    if (!clientRef.current) clientRef.current = makeReference();
    setProcessing(true);
    try {
      // The server re-checks the network and the amount range.
      const data = await createAirtimeTransaction({
        network,
        amount: finalAmount,
        phone: phone.trim(),
        clientReference: clientRef.current,
        payWith: "wallet",
      });
      clientRef.current = null;
      if (data.wallet) applyBalance(data.wallet.balance);
      await continueAfterOrder(router, data, "airtime");
    } catch (error) {
      clientRef.current = null;
      setSubmitError(errorMessage(error, "Purchase could not be completed. Please try again."));
      setProcessing(false);
      refreshWallet();
    }
  };

  return (
    <div className={screenClass}>
      <h1 className="sr-only">Buy airtime</h1>

      <NumberCard
        inputId="airtime-phone"
        phone={phone}
        onPhone={setNumber}
        network={network}
        onChooseNetwork={chooseManually}
        onPickNumber={pickNumber}
        error={phoneError}
      />

      <section aria-labelledby="amount-label" className="card flex min-h-0 flex-1 flex-col gap-3 rounded-[22px] p-3.5 lg:flex-none">
        <span id="amount-label" className="text-[13px] text-ink-500">
          Amount
        </span>
        <div role="radiogroup" aria-labelledby="amount-label" className="grid min-h-0 flex-1 grid-cols-3 grid-rows-4 gap-2 lg:min-h-[260px]">
          {AMOUNTS.map((value) => {
            const on = !custom && amount === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setAmount(value);
                  setCustom("");
                  setSubmitError("");
                }}
                className={`focus-ring press flex min-h-[44px] items-center justify-center rounded-[14px] border-[1.5px] text-[16px] font-semibold tabular-nums text-ink-900 ${
                  on ? "border-[#4f46e5] bg-[#ede9fe] dark:border-[#a5b4fc] dark:bg-[#1e1b3a]" : "border-transparent bg-slate-100"
                }`}
              >
                {formatNaira(value)}
              </button>
            );
          })}
        </div>
        <label
          className={`flex h-12 shrink-0 items-center gap-2 rounded-[14px] border-[1.5px] bg-slate-100 px-3.5 ${
            custom && amountValid ? "border-[#4f46e5] dark:border-[#a5b4fc]" : customError ? "border-red-400" : "border-transparent"
          }`}
        >
          <span className="text-[19px] font-semibold text-ink-500">₦</span>
          <input
            type="text"
            inputMode="numeric"
            value={custom}
            onChange={(e) => {
              setCustom(e.target.value.replace(/\D/g, "").slice(0, 5));
              setSubmitError("");
            }}
            placeholder="Or type an amount"
            aria-label="Other amount"
            className="min-w-0 flex-1 bg-transparent text-base font-semibold text-ink-900 tabular-nums outline-none placeholder:font-normal placeholder:text-ink-400"
          />
          <span className={`shrink-0 text-[12px] ${customError ? "text-red-500" : "text-ink-400"}`}>{customError || "₦100 – ₦10,000"}</span>
        </label>
      </section>

      {processing && amountValid && (
        <SendingScreen title="Sending your airtime…" what={`${formatNaira(finalAmount)} airtime`} network={network} to={phone} amount={formatNaira(finalAmount)} />
      )}

      <PayPanel
        amount={amountValid ? finalAmount : NaN}
        buyLabel={amountValid ? `Buy ${formatNaira(finalAmount)} airtime` : ""}
        idleLabel="Choose an amount"
        processing={processing}
        error={submitError}
        onBuy={buy}
      />
    </div>
  );
}
