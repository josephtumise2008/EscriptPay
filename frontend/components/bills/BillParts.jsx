"use client";

import { useEffect } from "react";
import { Check, Loader2, X, AlertCircle, RotateCcw } from "lucide-react";

// Pieces of the 2026 Cable TV and Electricity screens.

// Smartcard / meter number with the owner's name from the supplier check.
export function AccountCard({ id, label, placeholder, value, onChange, check, hint }) {
  const badge =
    check.status === "checking" ? (
      <span className="flex h-[30px] shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3 text-[12px] font-semibold text-ink-500">
        <Loader2 size={13} className="animate-spin" aria-hidden="true" /> Checking
      </span>
    ) : check.status === "ok" ? (
      <span className="flex h-[30px] shrink-0 items-center gap-1 rounded-full bg-[#dcfce7] px-3 text-[12px] font-bold text-[#15803d] dark:bg-[#0f2e1c] dark:text-[#4ade80]">
        <Check size={13} strokeWidth={3} aria-hidden="true" /> Verified
      </span>
    ) : check.status === "invalid" ? (
      <span className="flex h-[30px] shrink-0 items-center rounded-full bg-[#fee2e2] px-3 text-[12px] font-bold text-[#dc2626] dark:bg-[#3a1212] dark:text-[#f87171]">Not found</span>
    ) : check.status === "error" ? (
      <button type="button" onClick={check.recheck} className="focus-ring flex h-[30px] shrink-0 items-center gap-1 rounded-full bg-slate-100 px-3 text-[12px] font-bold text-ink-900">
        <RotateCcw size={12} aria-hidden="true" /> Retry
      </button>
    ) : null;

  return (
    <section className="card shrink-0 rounded-[22px] px-3.5 py-3">
      <label htmlFor={id} className="text-[13px] text-ink-500">
        {label}
      </label>
      <div className="mt-1.5 flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 16))}
          aria-invalid={check.status === "invalid" ? "true" : "false"}
          aria-describedby={`${id}-status`}
          className="min-w-0 flex-1 bg-transparent text-[21px] font-semibold tracking-[0.02em] text-ink-900 tabular-nums outline-none placeholder:text-ink-300"
        />
        {badge}
      </div>
      <p id={`${id}-status`} aria-live="polite" className="mt-2 min-h-[20px] text-[13.5px]">
        {check.status === "ok" ? (
          <>
            <span className="text-ink-500">Name: </span>
            <b className="text-ink-900">{check.name}</b>
          </>
        ) : check.status === "invalid" || check.status === "error" ? (
          <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-red-500">
            <AlertCircle size={13} aria-hidden="true" /> {check.message}
          </span>
        ) : (
          <span className="text-[12.5px] text-ink-500">{hint}</span>
        )}
      </p>
    </section>
  );
}

// Bottom sheet list (electricity companies).
export function PickerSheet({ title, options, value, onPick, onClose }) {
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
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80dvh] w-full max-w-md flex-col rounded-t-3xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-base font-semibold text-ink-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="focus-ring flex h-9 w-9 items-center justify-center rounded-full text-ink-500 hover:bg-slate-100">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <ul className="space-y-1 overflow-y-auto overscroll-contain">
          {options.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                onClick={() => onPick(o.value)}
                className="focus-ring press flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left hover:bg-slate-100"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f59e0b] text-[9px] font-extrabold text-[#000000]">{o.tag}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-ink-900">{o.title}</span>
                  {o.detail && <span className="block truncate text-[12px] text-ink-500">{o.detail}</span>}
                </span>
                {value === o.value && <Check size={18} className="text-ink-900" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// Selected / not selected tile colours (same as Buy Data).
export const tileCls = (on) =>
  on ? "border-[#4f46e5] bg-[#ede9fe] dark:border-[#a5b4fc] dark:bg-[#1e1b3a]" : "border-transparent";
