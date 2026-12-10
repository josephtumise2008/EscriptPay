"use client";

import { useState } from "react";
import Link from "next/link";
import { User, Lock, Moon, Bell, CircleHelp, LogOut, ChevronRight, ChevronDown, Eye, EyeOff, Loader2, BarChart3, Plus } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useWallet } from "@/lib/wallet-context";
import { useLogout, LogoutErrorToast } from "@/hooks/useLogout";
import { usePushAlerts } from "@/lib/push";
import { initials, formatNaira } from "@/lib/format";
import { passwordStrength } from "@/lib/password";
import { NIGERIAN_STATES } from "@/lib/states";
import { BUSINESS } from "@/lib/data";
import Select from "@/components/ui/Select";
import InstallApp from "@/components/InstallApp";
import ThemeSwitch from "@/components/ThemeSwitch";
import { MASKED } from "@/components/WalletBalance";

// Account tab (2026 design): one long page. Personal details and password
// open right here in the list instead of on separate pages.

const row = "focus-ring flex min-h-[54px] w-full items-center gap-3 text-left text-[15px] font-medium text-ink-900";
const iconBox = "flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[11px] bg-slate-100 text-[#0e7490] dark:text-[#67e8f9]";
const groupCls = "card rounded-[22px] px-4 [&>*+*]:border-t [&>*+*]:border-slate-200";

function Message({ msg }) {
  if (!msg.text) return null;
  return (
    <p role={msg.type === "error" ? "alert" : "status"} className={`text-[13px] font-medium ${msg.type === "error" ? "text-red-500" : "text-[#15803d] dark:text-[#4ade80]"}`}>
      {msg.text}
    </p>
  );
}

function SaveButton({ busy, children }) {
  return (
    <button type="submit" disabled={busy} className="ep-gradient focus-ring press flex h-12 w-full items-center justify-center gap-2 rounded-full text-[15px] font-bold text-[#ffffff] disabled:opacity-60">
      {busy && <Loader2 size={17} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

function PersonalForm({ user, saveProfile }) {
  const [p, setP] = useState({ name: user.name || "", phone: user.phone || "", state: user.state || "" });
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const result = await saveProfile({ name: p.name, phone: p.phone, state: p.state });
    setBusy(false);
    setMsg(result?.error ? { type: "error", text: result.error } : { type: "success", text: "Saved." });
    setTimeout(() => setMsg({ type: "", text: "" }), 3500);
  };
  return (
    <form onSubmit={submit} className="space-y-3.5 pb-4 pt-1">
      <div>
        <label htmlFor="pf-name" className="mb-1.5 block text-[13px] text-ink-500">Full name</label>
        <input id="pf-name" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} className="input-base" autoComplete="name" />
      </div>
      <div>
        <label htmlFor="pf-email" className="mb-1.5 block text-[13px] text-ink-500">Email (can&apos;t be changed)</label>
        <input id="pf-email" value={user.email} disabled className="input-base cursor-not-allowed text-ink-500" />
      </div>
      <div>
        <label htmlFor="pf-phone" className="mb-1.5 block text-[13px] text-ink-500">Phone number</label>
        <input id="pf-phone" type="tel" value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} className="input-base" autoComplete="tel" />
      </div>
      <Select
        id="pf-state"
        label="State"
        hideLabel={false}
        value={p.state}
        onChange={(v) => setP({ ...p, state: v })}
        placeholder="Select your state"
        options={NIGERIAN_STATES.map((st) => ({ value: st, label: st }))}
      />
      <SaveButton busy={busy}>{busy ? "Saving…" : "Save changes"}</SaveButton>
      <Message msg={msg} />
    </form>
  );
}

function PasswordForm({ savePassword }) {
  const [pwd, setPwd] = useState({ current: "", next: "", confirm: "" });
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);
  const strength = passwordStrength(pwd.next);
  const submit = async (e) => {
    e.preventDefault();
    if (pwd.next.length < 8) return setMsg({ type: "error", text: "New password must be at least 8 characters." });
    if (pwd.next !== pwd.confirm) return setMsg({ type: "error", text: "New passwords do not match." });
    setBusy(true);
    const { error } = await savePassword(pwd.current, pwd.next);
    setBusy(false);
    if (error) return setMsg({ type: "error", text: error });
    setPwd({ current: "", next: "", confirm: "" });
    setMsg({ type: "success", text: "Password changed." });
    setTimeout(() => setMsg({ type: "", text: "" }), 3500);
  };
  const field = (key, label, auto) => (
    <div>
      <label htmlFor={`pw-${key}`} className="mb-1.5 block text-[13px] text-ink-500">{label}</label>
      <input
        id={`pw-${key}`}
        type={show ? "text" : "password"}
        value={pwd[key]}
        onChange={(e) => setPwd({ ...pwd, [key]: e.target.value })}
        className="input-base"
        autoComplete={auto}
      />
    </div>
  );
  return (
    <form onSubmit={submit} className="space-y-3.5 pb-4 pt-1">
      {field("current", "Current password", "current-password")}
      {field("next", "New password", "new-password")}
      {pwd.next && (
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
            <div className={`h-full rounded-full ${strength.color}`} style={{ width: `${(strength.score / 5) * 100}%` }} />
          </div>
          <span className={`text-[12px] font-semibold ${strength.text}`}>{strength.label}</span>
        </div>
      )}
      {field("confirm", "Confirm new password", "new-password")}
      <button type="button" onClick={() => setShow((v) => !v)} className="focus-ring flex items-center gap-1.5 rounded text-[13px] font-semibold text-ink-500">
        {show ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
        {show ? "Hide passwords" : "Show passwords"}
      </button>
      <SaveButton busy={busy}>{busy ? "Changing…" : "Change password"}</SaveButton>
      <Message msg={msg} />
    </form>
  );
}

function NotificationsRow() {
  const { state, enable, disable } = usePushAlerts();
  const [busy, setBusy] = useState(false);
  const value =
    state === "on" ? "On" : state === "off" ? "Off" : state === "blocked" ? "Blocked" : state === "install-first" ? "Install app first" : state === "loading" ? "" : "Not supported";
  const canToggle = state === "on" || state === "off";
  return (
    <button
      type="button"
      disabled={!canToggle || busy}
      onClick={async () => {
        setBusy(true);
        if (state === "on") await disable();
        else await enable();
        setBusy(false);
      }}
      className={`${row} disabled:cursor-default`}
    >
      <span className={iconBox}><Bell size={18} aria-hidden="true" /></span>
      <span className="flex-1">Notifications</span>
      <span className="text-[12.5px] text-ink-500">{busy ? "…" : value}</span>
    </button>
  );
}

export default function AccountPage() {
  const { user, saveProfile, savePassword } = useAuth();
  const { balance, hidden } = useWallet();
  const { logout, busy: loggingOut, error: logoutError } = useLogout();
  const [open, setOpen] = useState("");

  if (!user) return null;
  const toggle = (key) => setOpen((v) => (v === key ? "" : key));

  const expand = (id, Icon, label) => (
    <button type="button" onClick={() => toggle(id)} aria-expanded={open === id} aria-controls={`${id}-panel`} className={row}>
      <span className={iconBox}><Icon size={18} aria-hidden="true" /></span>
      <span className="flex-1">{label}</span>
      <ChevronDown size={18} className={`text-ink-400 transition-transform ${open === id ? "rotate-180" : ""}`} aria-hidden="true" />
    </button>
  );

  return (
    <div className="-mt-2 flex flex-col gap-2.5 lg:mt-0 lg:max-w-2xl">
      <h1 className="sr-only">Account</h1>

      <section className="card flex items-center gap-3.5 rounded-[24px] p-4">
        <span className="ep-gradient flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full text-[20px] font-bold text-[#ffffff]">
          {initials(user.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-bold text-ink-900">{user.name}</span>
          <span className="block truncate text-[12.5px] text-ink-500">{user.email}</span>
          {user.phone && <span className="block truncate text-[12.5px] text-ink-500">{user.phone}</span>}
        </span>
        <button
          type="button"
          onClick={() => {
            setOpen("personal");
            setTimeout(() => document.getElementById("personal-panel")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
          }}
          className="focus-ring press flex h-[34px] shrink-0 items-center rounded-full bg-slate-100 px-3.5 text-[13px] font-semibold text-ink-900"
        >
          Edit
        </button>
      </section>

      <section className="card flex items-center gap-3 rounded-[22px] px-4 py-3.5">
        <Link href="/wallet" className="focus-ring flex min-w-0 flex-1 flex-col gap-0.5 rounded-lg">
          <span className="text-[12.5px] text-ink-500">Wallet balance</span>
          <span className="text-[20px] font-bold tabular-nums text-ink-900">{balance === null ? "…" : hidden ? MASKED : formatNaira(balance)}</span>
        </Link>
        <Link href="/wallet?fund=1" className="ep-gradient focus-ring press flex h-[38px] shrink-0 items-center gap-1 rounded-full px-4 text-[13.5px] font-bold text-[#ffffff]">
          <Plus size={15} strokeWidth={2.6} aria-hidden="true" />
          Add money
        </Link>
      </section>

      <section aria-label="Your account" className={groupCls}>
        <div>
          {expand("personal", User, "Personal details")}
          {open === "personal" && (
            <div id="personal-panel">
              <PersonalForm user={user} saveProfile={saveProfile} />
            </div>
          )}
        </div>
        <div>
          {expand("password", Lock, "Password & security")}
          {open === "password" && (
            <div id="password-panel">
              <PasswordForm savePassword={savePassword} />
            </div>
          )}
        </div>
        <div className={row}>
          <span className={iconBox}><Moon size={18} aria-hidden="true" /></span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span>Dark mode</span>
            <span className="text-[12px] font-normal text-ink-500">Follows your phone until you switch</span>
          </span>
          <ThemeSwitch />
        </div>
        <NotificationsRow />
      </section>

      <section aria-label="Help and more" className={groupCls}>
        <a href={`mailto:${BUSINESS.supportEmail}?subject=${encodeURIComponent("EscriptPay help")}`} className={row}>
          <span className={iconBox}><CircleHelp size={18} aria-hidden="true" /></span>
          <span className="flex-1">Help &amp; support</span>
          <ChevronRight size={17} className="text-ink-400" aria-hidden="true" />
        </a>
        <InstallApp variant="row" rowClass={row} iconBox={iconBox} />
        {user.role === "admin" && (
          <Link href="/admin" className={row}>
            <span className={iconBox}><BarChart3 size={18} aria-hidden="true" /></span>
            <span className="flex-1">Business (admin)</span>
            <ChevronRight size={17} className="text-ink-400" aria-hidden="true" />
          </Link>
        )}
        <button type="button" onClick={logout} disabled={loggingOut} className={`${row} font-semibold text-red-600 disabled:opacity-60`}>
          <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[11px] bg-slate-100 text-red-600">
            <LogOut size={18} aria-hidden="true" />
          </span>
          <span className="flex-1">{loggingOut ? "Logging out…" : "Log out"}</span>
        </button>
      </section>
      <LogoutErrorToast message={logoutError} />
    </div>
  );
}
