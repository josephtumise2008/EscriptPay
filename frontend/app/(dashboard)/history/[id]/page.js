"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Clock, RotateCcw, X, Share2 } from "lucide-react";
import Logo from "@/components/Logo";
import LoadingSpinner from "@/components/LoadingSpinner";
import BillDeliverables from "@/components/bills/BillDeliverables";
import { orderTitle, orderTo } from "@/components/OrderBadge";
import { getTransaction, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { toLocalNumber } from "@/lib/networks";
import { isBill, meterTypeLabel } from "@/lib/bills";
import { orderState } from "@/lib/orderState";

// Receipt (2026 design), matching the order status screen.

const STATUS = {
  delivered: { label: "Delivered", icon: Check, ring: "bg-[#16a34a] text-[#ffffff]", text: "text-[#15803d] dark:text-[#4ade80]" },
  refunded: { label: "Refunded to your wallet", icon: RotateCcw, ring: "bg-[#6366f1] text-[#ffffff]", text: "text-[#4f46e5] dark:text-[#a5b4fc]" },
  failed: { label: "Not delivered", icon: X, ring: "bg-[#dc2626] text-[#ffffff]", text: "text-[#dc2626] dark:text-[#f87171]" },
  payment: { label: "Waiting for payment", icon: Clock, ring: "bg-[#f59e0b] text-[#ffffff]", text: "text-[#b45309] dark:text-[#fcd34d]" },
  slow: { label: "Taking longer than usual", icon: Clock, ring: "bg-[#f59e0b] text-[#ffffff]", text: "text-[#b45309] dark:text-[#fcd34d]" },
  sending: { label: "Sending", icon: Clock, ring: "bg-[#6366f1] text-[#ffffff]", text: "text-[#4f46e5] dark:text-[#a5b4fc]" },
};
const OK = "bg-[#dcfce7] text-[#15803d] dark:bg-[#0f2e1c] dark:text-[#4ade80]";
const WAIT = "bg-[#fef3c7] text-[#b45309] dark:bg-[#3a2a08] dark:text-[#fcd34d]";
const BAD = "bg-[#fee2e2] text-[#dc2626] dark:bg-[#3a1212] dark:text-[#f87171]";
const VIO = "bg-[#ede9fe] text-[#4f46e5] dark:bg-[#1e1b3a] dark:text-[#a5b4fc]";

export default function ReceiptPage() {
  const params = useParams();
  const router = useRouter();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id || "";
  const [tx, setTx] = useState(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    let active = true;
    getTransaction(id)
      .then(({ transaction }) => {
        if (!active) return;
        setNow(Date.now());
        setTx(transaction);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.response?.status === 401) router.replace(`/login?next=/history/${encodeURIComponent(id)}`);
        else setError(errorMessage(err, "We could not find this order."));
      });
    return () => {
      active = false;
    };
  }, [id, router]);

  if (error) {
    return (
      <div className="card mx-auto flex max-w-xl flex-col items-center gap-3 rounded-[26px] px-6 py-12 text-center">
        <p className="text-[18px] font-bold text-ink-900">Receipt not found</p>
        <p className="max-w-sm text-[14px] text-ink-500">{error}</p>
        <Link href="/history" className="ep-gradient focus-ring press mt-2 flex h-11 items-center rounded-full px-6 text-[14px] font-bold text-[#ffffff]">
          Back to history
        </Link>
      </div>
    );
  }
  if (!tx) {
    return (
      <div className="flex justify-center py-20">
        <LoadingSpinner />
      </div>
    );
  }

  const state = orderState(tx, now);
  const s = STATUS[state];
  const bill = isBill(tx);
  const [whole, kobo] = Number(tx.amount || 0).toFixed(2).split(".");
  const what = bill ? `${tx.network || ""} · ${orderTitle(tx)}` : `${tx.network} ${tx.type === "airtime" ? "airtime" : orderTitle(tx)}`;

  const rows = [
    ...(bill
      ? [
          { k: tx.type === "cable" ? "Smartcard" : tx.type === "electricity" ? `Meter (${meterTypeLabel(tx.meterType)})` : "Profile ID", v: tx.account },
          ...(tx.customerName ? [{ k: "Name", v: tx.customerName }] : []),
          { k: "Provider", v: tx.network },
        ]
      : [
          { k: "To", v: orderTo(tx) },
          { k: "Network", v: tx.network },
        ]),
    { k: "Paid with", v: tx.paymentProvider === "wallet" ? "Wallet" : tx.paymentProvider === "paystack" ? "Card / bank" : "Direct" },
    { k: "Order ID", v: tx.transactionId },
    ...(tx.providerReference ? [{ k: "Network ref", v: tx.providerReference }] : []),
    { k: "Date", v: formatDateTime(tx.createdAt) },
  ].filter((r) => r.v);

  const payment =
    state === "refunded"
      ? ["Refunded", VIO]
      : tx.paymentStatus === "successful" || tx.paymentProvider === "wallet"
        ? ["Successful", OK]
        : tx.paymentStatus === "pending"
          ? ["Pending", WAIT]
          : ["Failed", BAD];
  const delivery =
    state === "delivered" ? ["Delivered", OK] : state === "refunded" || state === "failed" ? ["Not delivered", BAD] : ["In progress", WAIT];

  const buyAgainHref = bill
    ? { cable: "/cable-tv", electricity: "/electricity", exam: "/exam-pins" }[tx.type]
    : tx.type === "airtime"
      ? `/buy-airtime?network=${encodeURIComponent(tx.network)}&amount=${tx.amount}&phone=${encodeURIComponent(toLocalNumber(tx.phone || ""))}`
      : `/buy-data?network=${encodeURIComponent(tx.network)}&phone=${encodeURIComponent(toLocalNumber(tx.phone || ""))}${tx.planId ? `&plan=${encodeURIComponent(tx.planId)}` : ""}`;

  const share = async () => {
    const text = [
      "EscriptPay receipt",
      `${what}: ₦${Number(tx.amount).toLocaleString("en-NG")}`,
      `Status: ${s.label}`,
      ...rows.map((r) => `${r.k}: ${r.v}`),
    ].join("\n");
    try {
      if (typeof navigator.share === "function") await navigator.share({ title: "EscriptPay receipt", text });
      else {
        await navigator.clipboard.writeText(text);
        setShared(true);
        setTimeout(() => setShared(false), 2000);
      }
    } catch {
      // closed
    }
  };

  return (
    <div className="-mt-2 mx-auto flex min-h-[calc(100dvh-var(--top-inset)-3.5rem-0.75rem)] max-w-xl flex-col gap-2.5 lg:mt-0 lg:min-h-0">
      <section className="receipt-sheet card overflow-hidden rounded-[26px]">
        <div className="flex items-center justify-between border-b border-slate-200 px-[18px] py-4">
          <Logo size={28} />
          <span className="text-[12px] font-semibold text-ink-500">RECEIPT</span>
        </div>
        <div className="flex flex-col items-center gap-2 px-[18px] pb-5 pt-6 text-center">
          <span className={`flex h-14 w-14 items-center justify-center rounded-full ${s.ring}`}>
            <s.icon size={28} strokeWidth={2.6} aria-hidden="true" />
          </span>
          <h1 className={`text-[15px] font-semibold ${s.text}`}>{s.label}</h1>
          <p className="flex items-baseline gap-[3px] font-semibold tabular-nums text-ink-900">
            <span className="text-[20px] opacity-90">₦</span>
            <span className="text-[36px] leading-none">{Number(whole).toLocaleString("en-NG")}</span>
            <span className="text-[18px] opacity-80">.{kobo}</span>
          </p>
          <p className="text-[13px] text-ink-500">
            {what} · {formatDateTime(tx.createdAt)}
          </p>
        </div>
        <div className="mx-[18px] border-t-2 border-dashed border-slate-200" />
        <dl className="px-[18px] pb-1 pt-1.5">
          {rows.map((r, i) => (
            <div key={r.k} className={`flex justify-between gap-3 py-[11px] text-[14px] ${i < rows.length - 1 ? "border-b border-slate-200" : ""}`}>
              <dt className="shrink-0 text-ink-500">{r.k}</dt>
              <dd className="min-w-0 break-all text-right font-semibold tabular-nums text-ink-900">{r.v}</dd>
            </div>
          ))}
        </dl>
        <div className="mx-[18px] mb-[18px] mt-1.5 grid grid-cols-2 gap-2">
          {[
            ["PAYMENT", payment],
            ["DELIVERY", delivery],
          ].map(([k, [v, cls]]) => (
            <span key={k} className={`flex flex-col items-center gap-px rounded-[14px] p-2.5 ${cls}`}>
              <span className="text-[11px] font-semibold opacity-85">{k}</span>
              <span className="text-[14px] font-bold">{v}</span>
            </span>
          ))}
        </div>
      </section>

      {bill && tx.status === "successful" && <BillDeliverables transaction={tx} />}

      <div className="flex-1" />
      <footer className="no-print grid shrink-0 grid-cols-2 gap-2.5 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:pb-0">
        <button
          type="button"
          onClick={share}
          className="ep-gradient focus-ring press flex h-[52px] items-center justify-center gap-2 rounded-full text-[15px] font-bold text-[#ffffff] shadow-[0_14px_30px_-14px_rgb(99_102_241/0.6)]"
        >
          {shared ? <Check size={18} aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
          {shared ? "Copied" : "Share receipt"}
        </button>
        <Link href={buyAgainHref || "/dashboard"} className="card focus-ring press flex h-[52px] items-center justify-center rounded-full text-[15px] font-semibold text-ink-900">
          Buy again
        </Link>
      </footer>
    </div>
  );
}
