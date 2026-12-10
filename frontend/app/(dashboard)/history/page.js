"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2 } from "lucide-react";
import LoadingSpinner from "@/components/LoadingSpinner";
import OrderBadge, { orderTitle, orderTo } from "@/components/OrderBadge";
import { getTransactions, errorMessage } from "@/lib/api";
import { formatNaira } from "@/lib/format";
import { orderState, ORDER_PILL } from "@/lib/orderState";

// History tab (2026 design): filter chips, then orders grouped by day.

const FILTERS = [
  ["all", "All"],
  ["data", "Data"],
  ["airtime", "Airtime"],
  ["bills", "Bills"],
];
const PAGE = 20;

const lagosDay = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date(d));
const lagosTime = (d) =>
  new Intl.DateTimeFormat("en-NG", { hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" }).format(new Date(d));

const dayLabel = (key, now) => {
  const today = lagosDay(now);
  const yesterday = lagosDay(now - 86400000);
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  const [y, m, d] = key.split("-").map(Number);
  const sameYear = String(y) === today.slice(0, 4);
  return new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d))
  );
};

export default function HistoryPage() {
  const [type, setType] = useState("all");
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const seq = useRef(0);

  const load = useCallback(async (filter, p) => {
    const mine = ++seq.current;
    try {
      const data = await getTransactions({ type: filter === "all" ? undefined : filter, page: p, limit: PAGE });
      if (mine !== seq.current) return;
      setNow(Date.now());
      setRows((old) => (p === 1 ? data.transactions || [] : [...old, ...(data.transactions || [])]));
      setPage(p);
      setPages(data.pagination?.pages || 1);
      setError("");
    } catch (err) {
      if (mine === seq.current) setError(errorMessage(err, "Could not load your history."));
    } finally {
      if (mine === seq.current) {
        setLoading(false);
        setMore(false);
      }
    }
  }, []);

  useEffect(() => {
    load(type, 1);
  }, [type, load]);

  const groups = [];
  for (const tx of rows) {
    const key = lagosDay(tx.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(tx);
    else groups.push({ key, items: [tx] });
  }

  return (
    <div className="-mt-2 flex flex-col gap-2.5 lg:mt-0 lg:max-w-2xl">
      <h1 className="sr-only">History</h1>

      <div role="tablist" aria-label="Filter orders" className="grid grid-cols-4 gap-1.5">
        {FILTERS.map(([value, label]) => {
          const on = type === value;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                if (on) return;
                setLoading(true);
                setRows([]);
                setType(value);
              }}
              className={`focus-ring press h-[34px] rounded-full text-[13px] ${on ? "bg-ink-900 font-bold text-slate-50" : "card font-medium text-ink-900"}`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <LoadingSpinner />
        </div>
      ) : error && rows.length === 0 ? (
        <div role="alert" className="card flex flex-wrap items-center gap-2 rounded-[22px] p-5 text-sm font-medium text-red-600">
          <AlertCircle size={18} aria-hidden="true" />
          {error}
          <button type="button" onClick={() => load(type, 1)} className="font-bold underline underline-offset-2">
            Try again
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 rounded-[22px] px-5 py-10 text-center">
          <p className="text-[15px] font-semibold text-ink-900">No orders here yet</p>
          <p className="text-[13px] text-ink-500">What you buy shows up here with its status.</p>
          <Link href="/buy-data" className="ep-gradient focus-ring press mt-1 flex h-10 items-center rounded-full px-5 text-[14px] font-bold text-[#ffffff]">
            Buy data
          </Link>
        </div>
      ) : (
        <>
          {groups.map((g) => (
            <section key={g.key} aria-label={dayLabel(g.key, now)} className="card rounded-[22px] px-3.5 py-0.5">
              <h2 className="flex h-[34px] items-center text-[12.5px] font-semibold text-ink-500">{dayLabel(g.key, now)}</h2>
              <ul>
                {g.items.map((tx) => {
                  const pill = ORDER_PILL[orderState(tx, now)];
                  return (
                    <li key={tx._id} className="border-t border-slate-200">
                      <Link href={`/history/${tx._id}`} className="focus-ring flex h-[62px] items-center gap-[11px] rounded-lg">
                        <OrderBadge tx={tx} size={38} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14.5px] font-semibold text-ink-900">{orderTitle(tx)}</span>
                          <span className="block truncate text-[12px] text-ink-500">
                            {orderTo(tx)} · {lagosTime(tx.createdAt)}
                          </span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-[14.5px] font-bold tabular-nums text-ink-900">{formatNaira(tx.amount)}</span>
                          <span className={`rounded-full px-2 py-px text-[10.5px] font-bold ${pill.cls}`}>{pill.label}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {page < pages && (
            <button
              type="button"
              disabled={more}
              onClick={() => {
                setMore(true);
                load(type, page + 1);
              }}
              className="card focus-ring press flex h-11 items-center justify-center gap-2 rounded-full text-[14px] font-semibold text-ink-900 disabled:opacity-60"
            >
              {more && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
              {more ? "Loading" : "Show older orders"}
            </button>
          )}
          {error && <p role="alert" className="text-center text-[12.5px] text-red-500">{error}</p>}
        </>
      )}
    </div>
  );
}
