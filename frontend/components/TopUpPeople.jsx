"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, X, Loader2 } from "lucide-react";
import { getNumbers, saveNumber, removeNumber, errorMessage } from "@/lib/api";
import { detectNetwork, toLocalNumber } from "@/lib/networks";
import { validateNigerianPhone } from "@/lib/validators";
import { useAuth } from "@/lib/auth-context";
import { readCache, writeCache } from "@/lib/cache";

// "Top up your people" on the home screen: one tap opens Buy Data with the
// person's number and network filled in. New customers start with ready-made
// names (My line, Family, Friend, Work) they can fill in and rename.

const PRESETS = ["My line", "Family", "Friend", "Work"];

// Network colours. If the official logo file exists at /networks/<slug>.png
// it is shown inside the circle instead of the name.
const NETWORKS = {
  MTN: { slug: "mtn", bg: "#ffcb05", ink: "#000000" },
  Airtel: { slug: "airtel", bg: "#e40000", ink: "#ffffff" },
  Glo: { slug: "glo", bg: "#3a9b3c", ink: "#ffffff" },
  "9mobile": { slug: "9mobile", bg: "#006b3e", ink: "#ffffff" },
};

const lastDigits = (phone) => `•• ${toLocalNumber(phone).slice(-4)}`;
const sameLabel = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

function NetworkCircle({ network }) {
  const n = NETWORKS[network];
  const [logo, setLogo] = useState(true);
  if (!n) {
    return <span className="flex h-[42px] w-[42px] items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-ink-600">?</span>;
  }
  return (
    <span
      className="relative flex h-[42px] w-[42px] items-center justify-center overflow-hidden rounded-full text-[11px] font-extrabold ring-[1.5px] ring-offset-[3px] ring-offset-white"
      style={{ background: n.bg, color: n.ink, "--tw-ring-color": n.bg }}
    >
      {network}
      {logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/networks/${n.slug}.png`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setLogo(false)}
        />
      )}
    </span>
  );
}

function PersonDialog({ person, onClose, onSaved }) {
  const id = useId();
  const [label, setLabel] = useState(person.label || "");
  const [phone, setPhone] = useState(person.phone ? toLocalNumber(person.phone) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nameRef = useRef(null);
  const network = detectNetwork(phone) || (person.phone && toLocalNumber(person.phone) === phone ? person.network : "");

  useEffect(() => {
    nameRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [busy, onClose]);

  const save = async (e) => {
    e.preventDefault();
    const name = label.trim();
    if (!name) return setError("Give this person a name, like Mum or Tunde.");
    const check = validateNigerianPhone(phone);
    if (!check.valid) return setError(check.message);
    setBusy(true);
    setError("");
    try {
      // A changed number replaces the old saved one.
      if (person.saved && toLocalNumber(person.phone) !== toLocalNumber(phone)) await removeNumber(person.phone);
      const saved = await saveNumber({ phone, label: name, network });
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err, "Could not save this number. Try again."));
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      onSaved(await removeNumber(person.phone));
    } catch (err) {
      setError(errorMessage(err, "Could not remove this number. Try again."));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/50 sm:items-center" onClick={() => !busy && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id={`${id}-t`} className="text-lg font-semibold text-ink-900">
            {person.saved ? "Edit person" : "Add a person"}
          </h2>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="focus-ring flex h-9 w-9 items-center justify-center rounded-full text-ink-500 hover:bg-slate-100">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <label htmlFor={`${id}-n`} className="mb-1.5 block text-sm font-medium text-ink-700">Name</label>
        <input
          ref={nameRef}
          id={`${id}-n`}
          value={label}
          maxLength={30}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Mum, Tunde, Office…"
          className="input-base"
        />

        <label htmlFor={`${id}-p`} className="mb-1.5 mt-4 block text-sm font-medium text-ink-700">Phone number</label>
        <input
          id={`${id}-p`}
          value={phone}
          inputMode="tel"
          autoComplete="tel"
          maxLength={14}
          onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ""))}
          placeholder="0803 456 7891"
          className="input-base tabular-nums"
        />
        <p className="mt-1.5 min-h-5 text-xs text-ink-500">{network ? `${network} number` : "We'll pick the network from the number."}</p>

        {error && <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-600">{error}</p>}

        <div className="mt-5 flex gap-2.5">
          {person.saved && (
            <button type="button" onClick={remove} disabled={busy} className="focus-ring press h-12 rounded-full px-5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60">
              Remove
            </button>
          )}
          <button type="submit" disabled={busy} className="ep-gradient focus-ring press inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full text-sm font-bold text-[#ffffff] disabled:opacity-70">
            {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

export default function TopUpPeople({ className = "" }) {
  const { user } = useAuth();
  const key = user ? `u:${user.id}:numbers` : null;
  const [saved, setSaved] = useState(null);
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    let active = true;
    const cached = key ? readCache(key, { persist: true }) : undefined;
    if (cached) setSaved(cached);
    getNumbers()
      .then(({ saved: rows }) => {
        if (!active) return;
        setSaved(rows);
        if (key) writeCache(key, rows, { persist: true });
      })
      .catch(() => active && setSaved((s) => s || []));
    return () => {
      active = false;
    };
  }, [key]);

  const onSaved = (rows) => {
    setSaved(rows);
    if (key) writeCache(key, rows, { persist: true });
    setDialog(null);
  };

  // Saved people first; then "My line" from the account phone; then empty
  // ready-made names until there are four.
  const people = (saved || []).map((n) => ({ ...n, label: n.label || "Saved", saved: true }));
  if (user?.phone && !people.some((p) => sameLabel(p.label, "My line") || toLocalNumber(p.phone) === toLocalNumber(user.phone))) {
    people.unshift({ label: "My line", phone: user.phone, network: detectNetwork(user.phone) || "", saved: false });
  }
  for (const preset of PRESETS) {
    if (people.length >= 4) break;
    if (!people.some((p) => sameLabel(p.label, preset))) people.push({ label: preset, empty: true });
  }

  const buyHref = (p) => `/buy-data?phone=${encodeURIComponent(toLocalNumber(p.phone))}${p.network ? `&network=${encodeURIComponent(p.network)}` : ""}`;

  return (
    <section aria-labelledby="people-heading" className={`card rounded-3xl px-3 pb-3 pt-3.5 ${className}`}>
      <div className="mb-2.5 flex items-baseline justify-between px-1">
        <h2 id="people-heading" className="text-[15px] font-semibold text-ink-900">Top up your people</h2>
        <button type="button" onClick={() => setEditing((v) => !v)} aria-pressed={editing} className="focus-ring rounded-lg px-1 text-[13px] font-medium text-ink-500 hover:text-ink-800">
          {editing ? "Done" : "Edit"}
        </button>
      </div>

      <ul className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {people.map((p) => {
          const inner = p.empty ? (
            <>
              <span className="flex h-[42px] w-[42px] items-center justify-center rounded-full border-[1.5px] border-dashed border-ink-300 text-ink-400">
                <Plus size={20} aria-hidden="true" />
              </span>
              <span className="mt-1.5 w-full truncate text-[12.5px] font-semibold leading-[18px] text-ink-800">{p.label}</span>
              <span className="text-[11px] leading-4 text-ink-400">Add</span>
            </>
          ) : (
            <>
              <span className="relative">
                <NetworkCircle network={p.network} />
                {editing && p.saved && (
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink-900 text-white ring-2 ring-white">
                    <Pencil size={10} aria-hidden="true" />
                  </span>
                )}
              </span>
              <span className="mt-1.5 w-full truncate text-[12.5px] font-semibold leading-[18px] text-ink-900">{p.label}</span>
              <span className="text-[11px] tabular-nums leading-4 text-ink-500">{lastDigits(p.phone)}</span>
            </>
          );
          const cls = "focus-ring press flex w-[62px] shrink-0 flex-col items-center rounded-2xl pt-1 text-center";
          return (
            <li key={p.phone || `empty-${p.label}`}>
              {p.empty || (editing && p.saved) || (editing && !p.saved) ? (
                <button type="button" className={cls} onClick={() => setDialog(p)} aria-label={p.empty ? `Add a number for ${p.label}` : `Edit ${p.label}`}>
                  {inner}
                </button>
              ) : (
                <Link href={buyHref(p)} className={cls} aria-label={`Buy data for ${p.label}, ${p.network || ""} ${lastDigits(p.phone)}`}>
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
        <li>
          <button type="button" onClick={() => setDialog({ label: "" })} className="focus-ring press flex w-[62px] shrink-0 flex-col items-center rounded-2xl pt-1 text-center" aria-label="Add a person">
            <span className="flex h-[42px] w-[42px] items-center justify-center rounded-full border-[1.5px] border-dashed border-ink-300 text-ink-400">
              <Plus size={20} aria-hidden="true" />
            </span>
            <span className="mt-1.5 text-[12.5px] font-semibold leading-[18px] text-ink-500">Add</span>
            <span className="text-[11px] leading-4 text-ink-400">person</span>
          </button>
        </li>
      </ul>

      {dialog && <PersonDialog person={dialog} onClose={() => setDialog(null)} onSaved={onSaved} />}
    </section>
  );
}
