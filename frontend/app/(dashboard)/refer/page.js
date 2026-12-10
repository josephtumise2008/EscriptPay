"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Gift, Loader2, AlertCircle, Check } from "lucide-react";
import LoadingSpinner from "@/components/LoadingSpinner";
import { getReferrals, getRewards, getGiftBox, openGiftBox, errorMessage } from "@/lib/api";
import { formatNaira, formatDateTime } from "@/lib/format";
import { useWallet } from "@/lib/wallet-context";

// Rewards tab (2026 design): what you've earned, today's gift box, invites,
// and recent rewards.

const card = "card rounded-[22px] p-3.5";

function Amount({ value }) {
  const [whole, kobo] = Number(value || 0).toFixed(2).split(".");
  return (
    <p className="mt-1 flex items-baseline gap-[3px] font-semibold tabular-nums">
      <span className="text-[19px] opacity-90">₦</span>
      <span className="text-[32px] leading-none">{Number(whole).toLocaleString("en-NG")}</span>
      <span className="text-[17px] opacity-80">.{kobo}</span>
    </p>
  );
}

function GiftCard() {
  const { refresh } = useWallet();
  const [gift, setGift] = useState(null);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getGiftBox()
      .then((g) => active && setGift(g))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!gift || !gift.enabled) return null;

  const open = async () => {
    setOpening(true);
    setError("");
    try {
      const g = await openGiftBox();
      setGift(g);
      if (g.status === "credited") refresh();
    } catch (err) {
      setError(errorMessage(err, "Could not open your gift. Please try again."));
    } finally {
      setOpening(false);
    }
  };

  let title = "Today's gift box is ready";
  let sub = `Open it, then buy ${formatNaira(gift.minPurchase)}+ data today to collect up to ${formatNaira(gift.maxPrize)}.`;
  let action = (
    <button
      type="button"
      onClick={open}
      disabled={opening}
      className="ep-gradient focus-ring press flex h-[38px] shrink-0 items-center gap-1.5 rounded-full px-4 text-[13.5px] font-bold text-[#ffffff] disabled:opacity-70"
    >
      {opening && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
      {opening ? "Opening" : "Open"}
    </button>
  );
  if (gift.opened) {
    action = null;
    if (gift.status === "credited") {
      title = `${formatNaira(gift.prize)} added to your wallet`;
      sub = "A new gift box opens tomorrow.";
    } else if (gift.status === "budget_out") {
      title = "Today's gifts have all been claimed";
      sub = "Be early tomorrow.";
    } else if (gift.status === "crediting") {
      title = `Adding ${formatNaira(gift.prize)} to your wallet…`;
      sub = "This takes a moment.";
    } else {
      title = `You won ${formatNaira(gift.prize)} cashback`;
      sub = `Buy ${formatNaira(gift.minPurchase)}+ data before midnight to collect it.`;
      action = (
        <Link href="/buy-data" className="ep-gradient focus-ring press flex h-[38px] shrink-0 items-center rounded-full px-4 text-[13.5px] font-bold text-[#ffffff]">
          Buy data
        </Link>
      );
    }
  }

  return (
    <section aria-labelledby="gift-title" className={`${card} flex items-center gap-3`} aria-live="polite">
      <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-[#fef3c7] text-[#b45309] dark:bg-[#3a2a08] dark:text-[#fcd34d]">
        <Gift size={26} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span id="gift-title" className="block text-[15.5px] font-bold text-ink-900">{title}</span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-ink-500">{error || sub}</span>
      </span>
      {action}
    </section>
  );
}

export default function RewardsPage() {
  const [refs, setRefs] = useState(null);
  const [rewards, setRewards] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getReferrals(), getRewards()])
      .then(([r, w]) => {
        if (!active) return;
        setRefs(r);
        setRewards(w);
      })
      .catch((err) => active && setError(errorMessage(err, "Could not load your rewards.")));
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div role="alert" className="card flex items-center gap-2 rounded-[22px] p-5 text-sm font-medium text-red-600">
        <AlertCircle size={18} aria-hidden="true" />
        {error}
      </div>
    );
  }
  if (!refs || !rewards) {
    return (
      <div className="flex justify-center py-20">
        <LoadingSpinner />
      </div>
    );
  }

  const message = `I buy cheap data, airtime, TV and electricity on EscriptPay. Sign up with my link: ${refs.link}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(refs.code);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  const share = async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "EscriptPay", text: message });
      } catch {
        // closed
      }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    }
  };

  const waiting = Math.max(0, (refs.invited || 0) - (refs.rewarded || 0));
  const list = all ? rewards.recent : rewards.recent.slice(0, 3);

  return (
    <div className="-mt-2 flex flex-col gap-2.5 lg:mt-0 lg:max-w-2xl">
      <h1 className="sr-only">Rewards</h1>

      <section className="ep-gradient relative overflow-hidden rounded-[26px] p-[18px] text-[#ffffff] shadow-[0_14px_30px_-14px_rgb(99_102_241/0.6)]">
        <span className="text-[13.5px] opacity-90">You&apos;ve earned so far</span>
        <Amount value={rewards.total} />
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          {[
            ["Gift cashback", rewards.gift],
            ["From invites", rewards.referral],
          ].map(([k, v]) => (
            <span key={k} className="flex flex-col gap-0.5 rounded-2xl bg-[#ffffff]/[0.16] px-3 py-2.5">
              <span className="text-[12px] opacity-85">{k}</span>
              <span className="text-[16px] font-bold tabular-nums">{formatNaira(v)}</span>
            </span>
          ))}
        </div>
      </section>

      <GiftCard />

      <section aria-labelledby="invite-title" className={`${card} flex flex-col gap-3`}>
        <span>
          <span id="invite-title" className="block text-[15.5px] font-bold text-ink-900">
            Invite friends, earn {formatNaira(refs.reward)} each
          </span>
          <span className="mt-0.5 block text-[12.5px] text-ink-500">Paid when they add {formatNaira(refs.minTopup)} or more</span>
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={copy}
            aria-label={`Copy invite code ${refs.code}`}
            className="focus-ring press flex h-11 min-w-0 flex-1 items-center justify-between rounded-[14px] bg-slate-100 px-3"
          >
            <span className="truncate text-[15px] font-bold tracking-[0.04em] text-ink-900">{refs.code}</span>
            <span className="flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-ink-500">
              {copied && <Check size={14} aria-hidden="true" />}
              {copied ? "Copied" : "Copy"}
            </span>
          </button>
          <button type="button" onClick={share} className="ep-gradient focus-ring press flex h-11 shrink-0 items-center rounded-[14px] px-4 text-[13.5px] font-bold text-[#ffffff]">
            Share link
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            ["Joined", refs.invited || 0],
            ["Rewarded", refs.rewarded || 0],
            ["Waiting", waiting],
          ].map(([k, v]) => (
            <span key={k} className="flex flex-col items-center gap-px rounded-xl bg-slate-100 py-2">
              <span className="text-[16px] font-bold tabular-nums text-ink-900">{v}</span>
              <span className="text-[11px] text-ink-500">{k}</span>
            </span>
          ))}
        </div>
      </section>

      <section aria-labelledby="recent-title" className="card rounded-[22px] px-3.5 py-1.5">
        <div className="flex h-[38px] items-center justify-between">
          <h2 id="recent-title" className="text-[15px] font-semibold text-ink-900">Recent rewards</h2>
          {rewards.recent.length > 3 && (
            <button type="button" onClick={() => setAll((v) => !v)} className="focus-ring rounded text-[13px] text-ink-500">
              {all ? "Show less" : "See all"}
            </button>
          )}
        </div>
        {list.length === 0 ? (
          <p className="border-t border-slate-200 py-4 text-[13px] text-ink-500">
            No rewards yet. Open today&apos;s gift box or invite a friend to get started.
          </p>
        ) : (
          <ul>
            {list.map((r) => {
              const gift = r.kind === "gift";
              const who = gift ? "" : r.description.replace(/^Referral reward · ?/, "").trim();
              return (
                <li key={r.id} className="flex h-[50px] items-center gap-2.5 border-t border-slate-200">
                  <span
                    aria-hidden="true"
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-[13px] font-extrabold ${
                      gift ? "bg-[#fef3c7] text-[#b45309] dark:bg-[#3a2a08] dark:text-[#fcd34d]" : "bg-[#ede9fe] text-[#4f46e5] dark:bg-[#1e1b3a] dark:text-[#a5b4fc]"
                    }`}
                  >
                    {gift ? "₦" : (who || "I").charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-ink-900">
                      {gift ? "Gift box cashback" : who ? `${who} joined and topped up` : "Invite reward"}
                    </span>
                    <span className="block text-[11.5px] text-ink-500">{formatDateTime(r.createdAt)}</span>
                  </span>
                  <span className="text-[14px] font-bold tabular-nums text-[#15803d] dark:text-[#4ade80]">+{formatNaira(r.amount)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
