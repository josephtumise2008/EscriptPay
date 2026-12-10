"use client";

import { useState } from "react";
import { Search, Loader2 } from "lucide-react";
import { getAdminCustomer, errorMessage } from "@/lib/api";
import { formatNaira, formatDateTime } from "@/lib/format";

// Business page: look up one customer's wallet balance, wallet history and
// latest orders by email or phone. Read-only.

const KIND = { funding: "Top-up", purchase: "Purchase", refund: "Refund", referral: "Referral reward", gift: "Gift cashback", cashback: "Cashback" };

export default function CustomerLookup() {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [customers, setCustomers] = useState(null);

  const search = async (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    setBusy(true);
    setError("");
    try {
      setCustomers(await getAdminCustomer(q.trim()));
    } catch (err) {
      setCustomers(null);
      setError(errorMessage(err, "Could not look that up."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="customers-heading">
      <h2 id="customers-heading" className="mb-3 font-display text-lg font-bold text-ink-800">
        Customers
      </h2>
      <form onSubmit={search} className="card flex items-center gap-2 p-2">
        <Search size={18} className="ml-2 shrink-0 text-ink-400" aria-hidden="true" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Email or phone number"
          aria-label="Customer email or phone number"
          className="min-w-0 flex-1 bg-transparent py-2 text-base text-ink-900 outline-none placeholder:text-ink-400 sm:text-sm"
        />
        <button type="submit" disabled={busy} className="ep-gradient focus-ring press inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-bold text-[#ffffff] disabled:opacity-60">
          {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          Look up
        </button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-500">{error}</p>}

      {customers?.map((c) => (
        <div key={c.id} className="card mt-3 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-ink-900">{c.name}</p>
              <p className="text-xs text-ink-500">
                {c.email} · {c.phone} · joined {formatDateTime(c.joinedAt)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-ink-500">Wallet balance</p>
              <p className="text-xl font-bold tabular-nums text-ink-900">{formatNaira(c.balance)}</p>
            </div>
          </div>

          <h3 className="mt-4 text-sm font-semibold text-ink-800">Wallet history</h3>
          {c.entries.length === 0 ? (
            <p className="mt-1 text-sm text-ink-500">No wallet movements yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100 text-sm">
              {c.entries.map((e) => (
                <li key={e.reference} className="flex items-start justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block font-medium text-ink-900">
                      {KIND[e.kind] || e.kind}
                      {e.status !== "successful" ? <span className="ml-1.5 text-xs text-amber-600">({e.status})</span> : null}
                    </span>
                    <span className="block truncate text-xs text-ink-500">
                      {e.description || e.reference} · {formatDateTime(e.createdAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className={`block font-semibold ${e.direction === "credit" ? "text-emerald-600" : "text-ink-900"}`}>
                      {e.direction === "credit" ? "+" : "−"}
                      {formatNaira(e.amount)}
                    </span>
                    {e.balanceAfter !== null && <span className="block text-xs text-ink-500">bal {formatNaira(e.balanceAfter)}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-4 text-sm font-semibold text-ink-800">Latest orders</h3>
          {c.orders.length === 0 ? (
            <p className="mt-1 text-sm text-ink-500">No orders yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100 text-sm">
              {c.orders.map((t) => (
                <li key={t.transactionId} className="flex items-start justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-ink-900">
                      {t.network} · {t.type === "airtime" ? "Airtime" : t.plan}
                    </span>
                    <span className="block truncate text-xs text-ink-500">
                      {t.transactionId} · {t.phone} · {formatDateTime(t.createdAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold tabular-nums text-ink-900">{formatNaira(t.amount)}</span>
                    <span className="block text-xs text-ink-500">{t.status}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </section>
  );
}
