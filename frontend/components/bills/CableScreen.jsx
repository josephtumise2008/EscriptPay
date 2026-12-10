"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { validateNigerianPhone } from "@/lib/validators";
import { toLocalNumber } from "@/lib/networks";
import { formatNaira } from "@/lib/format";
import { BILL_BADGES } from "@/lib/orderState";
import { PayPanel, SendingScreen, screenClass } from "@/components/BuyParts";
import { useBillsCatalog, useAccountCheck, useBillOrder } from "./useBills";
import { CatalogState } from "./BillCheckout";
import { AccountCard, tileCls } from "./BillParts";

// Cable TV (2026 design): provider, smartcard, package, pay from wallet.

function ProviderBadge({ id, size = 30 }) {
  const b = BILL_BADGES[id] || { tag: String(id || "").slice(0, 4), bg: "#64748b", ink: "#ffffff" };
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold"
      style={{ width: size, height: size, background: b.bg, color: b.ink, fontSize: Math.max(8, Math.round(size * 0.28)) }}
    >
      {b.tag}
    </span>
  );
}

export default function CableScreen() {
  const { user } = useAuth();
  const { catalog, error, loading, reload } = useBillsCatalog();
  const providers = (catalog?.cable || []).filter((g) => g.packages.length > 0);
  const [providerId, setProviderId] = useState("dstv");
  const provider = providers.find((p) => p.id === providerId) || providers[0];
  const [card, setCard] = useState("");
  const [packageCode, setPackageCode] = useState("");
  const myPhone = toLocalNumber(user?.phone || "");
  const [phone, setPhone] = useState(myPhone);
  const [phoneError, setPhoneError] = useState("");

  const check = useAccountCheck({ service: "cable", provider: provider?.id, account: card, minLength: 10 });
  const pkg = provider?.packages.find((p) => p.code === packageCode) || null;
  const order = useBillOrder(pkg ? pkg.price : NaN, "cable", { walletOnly: true });
  const needPhone = !validateNigerianPhone(myPhone).valid;

  const buy = () => {
    const ph = validateNigerianPhone(phone);
    if (!ph.valid) {
      setPhoneError(ph.message);
      return;
    }
    if (check.status !== "ok") {
      order.setError("Enter a valid smartcard number first.");
      return;
    }
    if (!pkg) {
      order.setError("Choose a package.");
      return;
    }
    order.submit({ service: "cable", provider: provider.id, packageCode: pkg.code, account: check.digits, phone: phone.trim() });
  };

  if (!catalog) {
    return (
      <div className={screenClass}>
        <h1 className="sr-only">Cable TV</h1>
        <CatalogState loading={loading} error={error || "Cable TV isn't available right now."} onRetry={reload} />
      </div>
    );
  }

  return (
    <div className={screenClass}>
      <h1 className="sr-only">Cable TV</h1>

      <div role="radiogroup" aria-label="Provider" className="grid shrink-0 grid-cols-3 gap-2">
        {providers.map((p) => {
          const on = p.id === provider?.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setProviderId(p.id);
                setPackageCode("");
              }}
              className={`card focus-ring press flex h-16 flex-col items-center justify-center gap-1 rounded-[18px] border-[1.5px] ${tileCls(on)}`}
            >
              <ProviderBadge id={p.id} />
              <span className="text-[12.5px] font-semibold text-ink-900">{p.name}</span>
            </button>
          );
        })}
      </div>

      <AccountCard
        id="cable-smartcard"
        label="Smartcard / IUC number"
        placeholder="7027 4433 91"
        value={card}
        onChange={setCard}
        check={check}
        hint="It's on your decoder or the back of your smartcard."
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

      <div
        role="radiogroup"
        aria-label="Package"
        className="grid min-h-0 flex-1 auto-rows-[calc((100%-24px)/4)] grid-cols-2 gap-2 overflow-y-auto overscroll-contain lg:auto-rows-[76px] lg:flex-none"
      >
        {provider.packages.map((p) => {
          const on = p.code === packageCode;
          return (
            <button
              key={p.code}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setPackageCode(p.code);
                order.setError("");
              }}
              className={`card focus-ring press flex min-h-[64px] flex-col justify-between rounded-[16px] border-[1.5px] px-3 py-2.5 text-left ${tileCls(on)}`}
            >
              <span className="line-clamp-2 text-[14.5px] font-semibold leading-tight text-ink-900">{p.name.replace(new RegExp(`^${provider.name}\\s*`, "i"), "")}</span>
              <span className="flex items-baseline justify-between gap-1 text-[13px]">
                <span className="text-ink-400 line-through">{p.networkPrice > p.price ? formatNaira(p.networkPrice) : ""}</span>
                <b className="tabular-nums text-ink-900">{formatNaira(p.price)}</b>
              </span>
            </button>
          );
        })}
      </div>

      {order.processing && pkg && (
        <SendingScreen
          title="Renewing your TV…"
          what={pkg.name}
          network={provider.name}
          to={check.name || check.digits}
          amount={formatNaira(pkg.price)}
          badge={<ProviderBadge id={provider.id} size={42} />}
        />
      )}

      <PayPanel
        amount={pkg ? pkg.price : NaN}
        buyLabel={pkg ? `Pay ${formatNaira(pkg.price)} for ${pkg.name.replace(new RegExp(`^${provider.name}\\s*`, "i"), "")}` : ""}
        idleLabel="Choose a package"
        processing={order.processing}
        error={order.error}
        onBuy={buy}
      />
    </div>
  );
}
