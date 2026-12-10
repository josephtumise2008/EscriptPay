"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Send, Check, Clock, RotateCcw, X, AlertCircle, ChevronRight, Banknote } from "lucide-react";
import { getTransaction, errorMessage } from "@/lib/api";
import { useWallet } from "@/lib/wallet-context";
import { formatNaira } from "@/lib/format";
import { describeTransaction, isAwaitingUpdate } from "@/lib/transactions";
import { isTrustedCheckoutUrl, openCheckout } from "@/lib/checkout";
import { toLocalNumber } from "@/lib/networks";
import { BUSINESS } from "@/lib/data";
import NetworkBadge from "@/components/NetworkBadge";
import BillDeliverables from "@/components/bills/BillDeliverables";
import { isBill, typeMeta } from "@/lib/bills";

// Order status (2026 design): sending → delivered, or taking longer → refunded.
// The page keeps checking by itself; the customer never has to refresh.

const SLOW_AFTER_MS = 3 * 60 * 1000;
const grad = "ep-gradient text-[#ffffff] shadow-[0_14px_30px_-14px_rgb(99_102_241/0.6)]";
const plain = "bg-white text-ink-900";

const spaced = (phone) => {
  const local = toLocalNumber(phone || "");
  return /^0\d{10}$/.test(local) ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}` : phone || "";
};

function Steps({ steps }) {
  return (
    <div className="mt-2 grid w-full grid-cols-3 gap-1.5" aria-hidden="true">
      {steps.map(([label, s]) => (
        <div key={label} className="flex flex-col items-center gap-1.5">
          <span
            className={`h-1 w-full rounded-full ${
              s === "done" ? "bg-[#6366f1]" : s === "now" ? "bg-[#c7d2fe] dark:bg-[#3b3970]" : "bg-slate-200"
            }`}
          />
          <span className={`text-[11.5px] ${s === "todo" ? "font-medium text-ink-500" : "font-semibold text-ink-900"}`}>{label}</span>
        </div>
      ))}
    </div>
  );
}

function SuccessContent() {
  const router = useRouter();
  const params = useSearchParams();
  const ref = params.get("ref") || "";

  const [loading, setLoading] = useState(true);
  const [transaction, setTransaction] = useState(null);
  const [error, setError] = useState("");
  const [unauthorized, setUnauthorized] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!ref) {
        router.replace("/history");
        return;
      }
      try {
        const { transaction: tx } = await getTransaction(ref);
        if (active) setTransaction(tx);
      } catch (err) {
        if (err?.response?.status === 401) {
          if (active) setUnauthorized(true);
        } else if (active) {
          setError(errorMessage(err, "We could not find this order."));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [ref, router]);

  useEffect(() => {
    if (unauthorized) router.replace(`/login?next=/success?ref=${encodeURIComponent(ref)}`);
  }, [unauthorized, ref, router]);

  // Keep checking while the order is open: every 2s at first, then 5s, then
  // every 20s for as long as the page is open.
  const awaiting = isAwaitingUpdate(transaction);
  const txRef = transaction?.transactionId || "";
  useEffect(() => {
    if (!awaiting || !txRef) return undefined;
    let active = true;
    let tries = 0;
    let timer;
    const tick = async () => {
      tries += 1;
      try {
        const { transaction: tx } = await getTransaction(txRef);
        if (active && tx) setTransaction(tx);
      } catch {
        // try again on the next tick
      }
      if (active) timer = setTimeout(tick, tries < 20 ? 2000 : tries < 80 ? 5000 : 20000);
    };
    timer = setTimeout(tick, 1500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [awaiting, txRef]);

  // Moves "sending" to "taking longer" on time, without a reload.
  useEffect(() => {
    if (!awaiting) return undefined;
    const t = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(t);
  }, [awaiting]);

  const { refresh: refreshWallet } = useWallet();
  const finalStatus = transaction?.status;
  useEffect(() => {
    if (finalStatus && finalStatus !== "pending") refreshWallet();
  }, [finalStatus, refreshWallet]);

  const frame = "mx-auto -mt-2 flex min-h-[calc(100dvh-var(--top-inset)-3.5rem-0.75rem)] max-w-xl flex-col gap-3 lg:mt-0 lg:min-h-0";

  if (loading) {
    return (
      <div className={frame} aria-busy="true">
        <div className="h-[300px] animate-pulse rounded-[26px] bg-white" />
        <div className="h-[200px] animate-pulse rounded-[22px] bg-white" />
      </div>
    );
  }

  if (error || !transaction) {
    return (
      <div className={frame}>
        <section className="card flex flex-col items-center gap-3 rounded-[26px] px-5 py-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-500">
            <AlertCircle size={30} aria-hidden="true" />
          </span>
          <h1 className="text-xl font-bold text-ink-900">Order not found</h1>
          <p className="text-sm text-ink-500">{error || "This order does not exist."}</p>
        </section>
        <div className="flex-1" />
        <Link href="/history" className={`focus-ring press mb-[calc(1rem+env(safe-area-inset-bottom))] flex h-[52px] items-center justify-center rounded-full text-base font-bold ${grad}`}>
          View history
        </Link>
      </div>
    );
  }

  const tx = transaction;
  const isAirtime = tx.type === "airtime";
  const bill = isBill(tx);
  const providerName = tx.network || (bill ? typeMeta(tx.type).short : "");
  const amount = formatNaira(tx.amount);
  const refundedAmount = formatNaira(Number.isFinite(tx.paymentAmountKobo) ? tx.paymentAmountKobo / 100 : tx.amount);
  const what = isAirtime ? `${amount} airtime` : tx.plan;
  const to = bill && tx.account ? tx.customerName || tx.account : spaced(tx.phone);
  const started = new Date(tx.createdAt).getTime();
  const slow = now - started >= SLOW_AFTER_MS;
  const paymentPending = tx.paymentStatus === "pending";
  const refunded = tx.status === "failed" && (tx.paymentProvider === "wallet" || /refund/.test(tx.failureReason || ""));

  const buyAgainHref = bill
    ? { cable: "/cable-tv", electricity: "/electricity", exam: "/exam-pins" }[tx.type]
    : isAirtime
      ? `/buy-airtime?network=${encodeURIComponent(tx.network)}&amount=${tx.amount}&phone=${encodeURIComponent(toLocalNumber(tx.phone || ""))}`
      : `/buy-data?network=${encodeURIComponent(tx.network)}&phone=${encodeURIComponent(toLocalNumber(tx.phone || ""))}${tx.planId ? `&plan=${encodeURIComponent(tx.planId)}` : ""}`;
  const reportHref = `mailto:${BUSINESS.supportEmail}?subject=${encodeURIComponent(`Order ${tx.transactionId} not delivered`)}&body=${encodeURIComponent(
    `Hi EscriptPay,\n\nMy order hasn't arrived.\n\nOrder: ${tx.transactionId}\nWhat: ${providerName} ${what}\nTo: ${tx.phone || tx.account || ""}\nAmount: ${amount}\n\nThanks.`
  )}`;
  const resumeCheckoutUrl = paymentPending && isTrustedCheckoutUrl(tx.checkoutUrl) ? tx.checkoutUrl : "";
  const net = providerName && !bill ? providerName : "the network";

  let view;
  if (tx.status === "successful") {
    view = {
      Icon: Check, spin: false, pop: true, iconCls: "bg-[#16a34a] text-[#ffffff]",
      title: "Delivered",
      sub: bill ? `${what} paid for ${to}.` : `${what} is now on ${to}.`,
      steps: [["Paid", "done"], [`Sent to ${net}`, "done"], ["Delivered", "done"]],
      primary: { label: "Buy again", href: buyAgainHref, cls: grad },
      secondary: { label: "Done", href: "/dashboard" },
    };
  } else if (refunded) {
    view = {
      Icon: RotateCcw, spin: false, pop: true, iconCls: "bg-[#ede9fe] text-[#4f46e5] dark:bg-[#1e1b3a] dark:text-[#a5b4fc]",
      title: `${refundedAmount} is back in your wallet`,
      sub: `${providerName ? `${providerName} didn’t` : "The network didn’t"} complete this order, so we refunded you. Nothing was lost. You can try again now.`,
      steps: [["Paid", "done"], ["Not delivered", "done"], ["Refunded", "done"]],
      primary: { label: "Try again", href: buyAgainHref, cls: grad },
      secondary: { label: "Done", href: "/dashboard" },
    };
  } else if (tx.status === "failed") {
    view = {
      Icon: X, spin: false, pop: true, iconCls: "bg-red-50 text-red-500",
      title: "This order didn’t go through",
      sub: describeTransaction(tx).message || "Something went wrong with this order.",
      steps: [["Paid", tx.paymentStatus === "successful" ? "done" : "todo"], ["Not delivered", "done"], ["Closed", "done"]],
      primary: { label: "Try again", href: buyAgainHref, cls: grad },
      secondary: { label: "Report a problem", href: reportHref, external: true },
    };
  } else if (paymentPending) {
    view = {
      Icon: Clock, spin: true, pop: false, iconCls: "bg-[#fef3c7] text-[#b45309] dark:bg-[#3a2a08] dark:text-[#fcd34d]",
      title: "Waiting for your payment",
      sub: "We haven’t received your payment yet. If you’ve paid, this page updates by itself.",
      steps: [["Paid", "now"], [`Sent to ${net}`, "todo"], ["Delivered", "todo"]],
      primary: { label: "Back to home", href: "/dashboard", cls: plain },
      secondary: { label: "View history", href: "/history" },
    };
  } else if (slow) {
    view = {
      Icon: Clock, spin: true, pop: false, iconCls: "bg-[#fef3c7] text-[#b45309] dark:bg-[#3a2a08] dark:text-[#fcd34d]",
      title: "Taking longer than usual",
      sub: `${providerName && !bill ? providerName : "The network"} is slow to respond right now. We’re checking for you. If it doesn’t go through, your ${amount} comes back to your wallet.`,
      steps: [["Paid", "done"], [`Sent to ${net}`, "now"], ["Delivered", "todo"]],
      primary: { label: "Back to home", href: "/dashboard", cls: plain },
      secondary: { label: "Report a problem", href: reportHref, external: true },
    };
  } else {
    view = {
      Icon: Send, spin: true, pop: false, iconCls: "bg-[#ede9fe] text-[#4f46e5] dark:bg-[#1e1b3a] dark:text-[#a5b4fc]",
      title: bill ? "Processing your payment…" : isAirtime ? "Sending your airtime…" : "Sending your data…",
      sub: "This usually takes a few seconds. You can leave this page, we’ll let you know.",
      steps: [["Paid", "done"], [`Sent to ${net}`, "now"], ["Delivered", "todo"]],
      primary: { label: "Back to home", href: "/dashboard", cls: plain },
      secondary: { label: "View history", href: "/history" },
    };
  }

  const rows = [
    { k: "To", v: bill ? tx.account || to : spaced(tx.phone) },
    ...(tx.customerName ? [{ k: "Name", v: tx.customerName }] : []),
    { k: "Paid with", v: tx.paymentProvider === "wallet" ? "Wallet" : "Card / transfer" },
    { k: "Order", v: tx.transactionId },
  ];

  const btn = "focus-ring press flex items-center justify-center rounded-full font-bold";
  const secondary = (s) =>
    s.external ? (
      <a href={s.href} className={`${btn} h-12 bg-white text-[15px] font-semibold text-ink-900`}>
        {s.label}
      </a>
    ) : (
      <Link href={s.href} className={`${btn} h-12 bg-white text-[15px] font-semibold text-ink-900`}>
        {s.label}
      </Link>
    );

  return (
    <div className={frame}>
      <h1 className="sr-only">Order status</h1>

      {/* Status */}
      <section role="status" aria-live="polite" className="card flex shrink-0 flex-col items-center gap-4 rounded-[26px] px-[18px] pb-7 pt-9 text-center">
        <div className="relative flex h-[120px] w-[120px] items-center justify-center">
          {view.spin && (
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
          )}
          <span className={`flex h-[92px] w-[92px] items-center justify-center rounded-full ${view.iconCls} ${view.pop ? "animate-scale-in" : ""}`}>
            <view.Icon size={40} strokeWidth={2.4} aria-hidden="true" />
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-[24px] font-bold tracking-[-0.01em] text-ink-900">{view.title}</p>
          <p className="mx-auto max-w-[300px] text-[15px] leading-relaxed text-ink-500">{view.sub}</p>
        </div>
        <Steps steps={view.steps} />
        {resumeCheckoutUrl && (
          <a
            href={resumeCheckoutUrl}
            onClick={(event) => {
              event.preventDefault();
              openCheckout({
                checkoutUrl: resumeCheckoutUrl,
                onSuccess: (r) => router.push(`/payment/callback?reference=${encodeURIComponent(r || tx.paymentReference || tx.transactionId)}`),
              }).catch(() => window.location.assign(resumeCheckoutUrl));
            }}
            className={`${btn} mt-1 h-11 gap-2 px-5 text-sm ${grad}`}
          >
            <Banknote size={16} aria-hidden="true" />
            Complete payment
          </a>
        )}
      </section>

      {/* Order */}
      <section aria-label="Order details" className="card shrink-0 rounded-[22px] px-4 py-1.5">
        <div className="flex items-center gap-3 border-b border-slate-200 py-4">
          {!bill && tx.network ? (
            <NetworkBadge network={tx.network} size={42} />
          ) : (
            <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-ink-700">
              {(providerName || "?").slice(0, 3)}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold text-ink-900">{what}</span>
            <span className="block text-[12.5px] text-ink-500">
              {providerName} {isAirtime ? "airtime" : bill ? "" : "data"}
            </span>
          </span>
          <span className="text-[17px] font-bold tabular-nums text-ink-900">{amount}</span>
        </div>
        {rows.map((r, i) => (
          <div key={r.k} className={`flex justify-between gap-3 py-3.5 text-[14px] ${i < rows.length - 1 ? "border-b border-slate-200" : ""}`}>
            <span className="text-ink-500">{r.k}</span>
            <span className="min-w-0 truncate text-right font-semibold tabular-nums text-ink-900">{r.v}</span>
          </div>
        ))}
        <Link href={`/history/${tx._id}`} className="focus-ring flex items-center justify-between border-t border-slate-200 py-3.5 text-[14px] font-semibold text-ink-900">
          View receipt
          <ChevronRight size={16} className="text-ink-400" aria-hidden="true" />
        </Link>
      </section>

      {bill && tx.status === "successful" && <BillDeliverables transaction={tx} />}

      <div className="flex-1" />

      <footer className="flex shrink-0 flex-col gap-2.5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <Link href={view.primary.href} className={`${btn} h-[52px] text-base ${view.primary.cls}`}>
          {view.primary.label}
        </Link>
        {secondary(view.secondary)}
      </footer>
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense fallback={null}>
      <SuccessContent />
    </Suspense>
  );
}
