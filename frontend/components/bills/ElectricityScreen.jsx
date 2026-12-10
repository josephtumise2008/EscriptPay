"use client";

import { useState } from "react";
import { ChevronDown, Zap } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { validateNigerianPhone } from "@/lib/validators";
import { toLocalNumber } from "@/lib/networks";
import { formatNaira } from "@/lib/format";
import { PayPanel, SendingScreen, screenClass } from "@/components/BuyParts";
import { useBillsCatalog, useAccountCheck, useBillOrder } from "./useBills";
import { CatalogState } from "./BillCheckout";
import { AccountCard, PickerSheet, tileCls } from "./BillParts";

// Electricity (2026 design): company, prepaid / postpaid, meter, amount,
// pay from wallet.

const PRESETS = [1000, 2000, 3000, 5000, 10000, 20000];

const DiscoBadge = ({ tag, size = 32 }) => (
  <span
    aria-hidden="true"
    className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#f59e0b] font-extrabold text-[#000000]"
    style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.26)) }}
  >
    {tag}
  </span>
);

export default function ElectricityScreen() {
  const { user } = useAuth();
  const { catalog, error, loading, reload } = useBillsCatalog();
  const el = catalog?.electricity;
  const [disco, setDisco] = useState("07");
  const [sheet, setSheet] = useState(false);
  const [meterType, setMeterType] = useState("01");
  const [meter, setMeter] = useState("");
  const [amount, setAmount] = useState(5000);
  const [custom, setCustom] = useState("");
  const myPhone = toLocalNumber(user?.phone || "");
  const [phone, setPhone] = useState(myPhone);
  const [phoneError, setPhoneError] = useState("");


  const company = el?.companies.find((c) => c.code === disco) || el?.companies[0];
  const check = useAccountCheck({ service: "electricity", provider: company?.code, account: meter, meterType, minLength: 10 });
  const value = custom ? Number(custom) : amount;
  const min = el?.min ?? 1000;
  const max = el?.max ?? 200000;
  const amountOk = Number.isInteger(value) && value >= min && value <= max;
  const order = useBillOrder(amountOk ? value : NaN, "electricity", { walletOnly: true });

  const needPhone = !validateNigerianPhone(myPhone).valid;
  const customError = custom && !amountOk ? `${formatNaira(min)} – ${formatNaira(max)}` : "";

  const buy = () => {
    const ph = validateNigerianPhone(phone);
    if (!ph.valid) {
      setPhoneError(ph.message);
      return;
    }
    if (check.status !== "ok") {
      order.setError("Enter a valid meter number first.");
      return;
    }
    order.submit({ service: "electricity", provider: company.code, meterType, amount: value, account: check.digits, phone: phone.trim() });
  };

  if (!catalog) {
    return (
      <div className={screenClass}>
        <h1 className="sr-only">Electricity</h1>
        <CatalogState loading={loading} error={error} onRetry={reload} />
      </div>
    );
  }

  return (
    <div className={`${screenClass} overflow-y-auto`}>
      <h1 className="sr-only">Electricity</h1>

      <button
        type="button"
        onClick={() => setSheet(true)}
        aria-label={`Electricity company: ${company?.name}. Change`}
        className="card focus-ring press flex h-14 shrink-0 items-center gap-2.5 rounded-[18px] px-3.5 text-left"
      >
        <DiscoBadge tag={company?.short} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-ink-900">
            {company?.name} ({company?.short})
          </span>
          <span className="block text-[12px] text-ink-500">Tap to change</span>
        </span>
        <ChevronDown size={18} strokeWidth={2.2} className="text-ink-900" aria-hidden="true" />
      </button>

      <div role="radiogroup" aria-label="Meter type" className="card grid shrink-0 grid-cols-2 gap-1.5 rounded-full p-1">
        {[
          ["01", "Prepaid"],
          ["02", "Postpaid"],
        ].map(([code, label]) => {
          const on = meterType === code;
          return (
            <button
              key={code}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setMeterType(code)}
              className={`focus-ring h-9 rounded-full text-[13.5px] ${on ? "bg-ink-900 font-bold text-slate-50" : "font-medium text-ink-900"}`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <AccountCard
        id="el-meter"
        label={meterType === "01" ? "Meter number" : "Meter / account number"}
        placeholder="4502 1188 7781"
        value={meter}
        onChange={setMeter}
        check={check}
        hint="We'll show the name on the meter before you pay."
      />

      {needPhone && (
        <label className="card flex h-12 shrink-0 items-center gap-2 rounded-[18px] px-3.5">
          <span className="text-[13px] text-ink-500">Your phone</span>
          <input
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value.replace(/[^\d+]/g, ""));
              setPhoneError("");
            }}
            placeholder="0803 456 7891"
            className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-ink-900 outline-none"
          />
          {phoneError && <span className="text-[12px] text-red-500">{phoneError}</span>}
        </label>
      )}

      <section aria-labelledby="el-amount" className="card flex shrink-0 flex-col gap-2.5 rounded-[22px] px-3.5 py-3">
        <span id="el-amount" className="text-[13px] text-ink-500">
          Amount
        </span>
        <div role="radiogroup" aria-labelledby="el-amount" className="grid grid-cols-3 gap-2">
          {PRESETS.map((v) => {
            const on = !custom && amount === v;
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setAmount(v);
                  setCustom("");
                  order.setError("");
                }}
                className={`focus-ring press flex h-[52px] items-center justify-center rounded-[14px] border-[1.5px] bg-slate-100 text-[16px] font-semibold tabular-nums text-ink-900 ${tileCls(on)}`}
              >
                {formatNaira(v)}
              </button>
            );
          })}
        </div>
        <label
          className={`flex h-[46px] items-center gap-2 rounded-[14px] border-[1.5px] bg-slate-100 px-3.5 ${
            custom && amountOk ? "border-[#4f46e5] dark:border-[#a5b4fc]" : customError ? "border-red-400" : "border-transparent"
          }`}
        >
          <span className="text-[18px] font-semibold text-ink-500">₦</span>
          <input
            type="text"
            inputMode="numeric"
            value={custom}
            onChange={(e) => {
              setCustom(e.target.value.replace(/\D/g, "").slice(0, 6));
              order.setError("");
            }}
            placeholder="Or type an amount"
            aria-label="Other amount"
            className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-ink-900 tabular-nums outline-none placeholder:font-normal placeholder:text-ink-400"
          />
          <span className={`shrink-0 text-[12px] ${customError ? "text-red-500" : "text-ink-400"}`}>{customError || `Min ${formatNaira(min)}`}</span>
        </label>
      </section>

      <div className="flex-1" />

      {order.processing && amountOk && (
        <SendingScreen
          title="Getting your token…"
          what={`${company?.short} ${meterType === "01" ? "prepaid" : "postpaid"}`}
          network={company?.short}
          to={check.name || check.digits}
          amount={formatNaira(value)}
          badge={<DiscoBadge tag={<Zap size={20} />} size={42} />}
        />
      )}

      {sheet && (
        <PickerSheet
          title="Electricity company"
          value={disco}
          options={(el?.companies || []).map((c) => ({ value: c.code, title: c.name, detail: c.short, tag: c.short }))}
          onClose={() => setSheet(false)}
          onPick={(v) => {
            setDisco(v);
            setSheet(false);
          }}
        />
      )}

      <PayPanel
        amount={amountOk ? value : NaN}
        buyLabel={amountOk ? (meterType === "01" ? `Pay ${formatNaira(value)} for token` : `Pay ${formatNaira(value)} bill`) : ""}
        idleLabel="Enter an amount"
        processing={order.processing}
        error={order.error}
        onBuy={buy}
      />
    </div>
  );
}
