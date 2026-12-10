"use client";

import NetworkBadge, { NETWORKS } from "@/components/NetworkBadge";
import { BILL_BADGES } from "@/lib/orderState";
import { typeMeta } from "@/lib/bills";

// The circle at the start of an order row: the network, the TV provider,
// or the service icon for electricity and exam PINs.
export default function OrderBadge({ tx, size = 38 }) {
  if (NETWORKS[tx.network]) return <NetworkBadge network={tx.network} size={size} />;
  const bill = BILL_BADGES[String(tx.serviceCode || tx.network || "").toLowerCase()];
  if (bill) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex shrink-0 items-center justify-center rounded-full font-extrabold"
        style={{ width: size, height: size, background: bill.bg, color: bill.ink, fontSize: Math.max(8, Math.round(size * 0.25)) }}
      >
        {bill.tag}
      </span>
    );
  }
  const Icon = typeMeta(tx.type).icon;
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#fef3c7] text-[#b45309] dark:bg-[#3a2a08] dark:text-[#fcd34d]"
      style={{ width: size, height: size }}
    >
      <Icon size={Math.round(size * 0.48)} aria-hidden="true" />
    </span>
  );
}

// "1.5GB · 14 days", "₦100 airtime", "Compact · 1 month"…
export const orderTitle = (tx) => (tx.type === "airtime" ? `₦${Number(tx.amount || 0).toLocaleString("en-NG")} airtime` : tx.plan || typeMeta(tx.type).label);

// Who it went to: the phone, or the smartcard / meter.
export const orderTo = (tx) => {
  if (tx.type === "cable" && tx.account) return `Smartcard ••${String(tx.account).slice(-4)}`;
  if (tx.type === "electricity" && tx.account) return `Meter ••${String(tx.account).slice(-4)}`;
  const p = String(tx.phone || "").replace(/^\+234/, "0");
  return p.length === 11 ? `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}` : p;
};
