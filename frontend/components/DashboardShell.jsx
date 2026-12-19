"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { LayoutDashboard, Wifi, Phone, History, UserRound, Settings, LogOut, ChevronLeft, Headset, Wallet, BarChart3, Tv, Zap, GraduationCap, Gift } from "lucide-react";
import Logo from "@/components/Logo";
import WalletPill from "@/components/WalletBalance";
import ThemeToggle from "@/components/ThemeToggle";
import ThemeSwitch from "@/components/ThemeSwitch";
import MaintenanceScreen from "@/components/MaintenanceScreen";
import WelcomeBackPopup from "@/components/WelcomeBackPopup";
import { isChristmasSeason } from "@/lib/season";
import { getAppConfig } from "@/lib/api";
import BackgroundGradient from "@/components/BackgroundGradient";
import LoadingSpinner from "@/components/LoadingSpinner";
import NotificationBell from "@/components/NotificationBell";
import PushPrompt from "@/components/PushPrompt";
import { useLogout, LogoutErrorToast } from "@/hooks/useLogout";
import { useAuth } from "@/lib/auth-context";
import { BUSINESS } from "@/lib/data";
import { initials } from "@/lib/format";
import { recordVisit, labelFor, resetTrail } from "@/lib/navHistory";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/wallet", label: "Wallet", icon: Wallet },
  { href: "/buy-data", label: "Buy Data", icon: Wifi },
  { href: "/buy-airtime", label: "Buy Airtime", icon: Phone },
  { href: "/cable-tv", label: "Cable TV", icon: Tv },
  { href: "/electricity", label: "Electricity", icon: Zap },
  { href: "/exam-pins", label: "Exam PINs", icon: GraduationCap },
  { href: "/history", label: "Transactions", icon: History },
  { href: "/refer", label: "Invite & earn", icon: Gift },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

// Bottom tab bar on phones: the everyday destinations, one tap away.
const TAB_ITEMS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard, match: ["/dashboard", "/success"] },
  { href: "/refer", label: "Rewards", icon: Gift, match: ["/refer"] },
  { href: "/history", label: "History", icon: History, match: ["/history"] },
  { href: "/profile", label: "Account", icon: UserRound, match: ["/profile", "/settings"] },
];

function MobileTabBar({ pathname }) {
  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-slate-50 from-60% to-transparent px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-4 lg:hidden"
    >
      {/* Page colour under and below the bar, down to the very bottom edge
          (also covers the strip phone browsers reveal while scrolling). */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-full h-24 bg-slate-50" />
      {/* Floating pill. Keeps clear of the phone's home indicator. */}
      <ul className="pointer-events-auto mx-auto grid h-[68px] max-w-md grid-cols-4 gap-1 rounded-full border border-slate-200/80 bg-white p-1.5 shadow-[0_12px_32px_-12px_rgb(15_23_42/0.35)]">
        {TAB_ITEMS.map((tab) => {
          const active = tab.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`focus-ring flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-[11.5px] transition-colors duration-200 ${
                  active
                    ? "bg-[#ede9fe] font-bold text-[#4f46e5] dark:bg-[#1e1b3a] dark:text-[#a5b4fc]"
                    : "font-medium text-ink-500 hover:text-ink-800"
                }`}
              >
                <tab.icon size={21} strokeWidth={1.8} aria-hidden="true" />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// Pages that get a "Back" control in the header. `fallback(search)` is used
// only when there is no in-app page to return to (opened from a link,
// bookmark or new tab).
// Pages that fill the phone screen with their own bottom panel (no tab bar).
const FULL_SCREEN = ["/buy-data", "/buy-airtime", "/success", "/cable-tv", "/electricity"];
const isFullScreen = (p) => FULL_SCREEN.includes(p) || /^\/history\/.+/.test(p);

// Tab pages show a big title on phones instead of a back button.
const TAB_TITLES = { "/refer": "Rewards", "/history": "History", "/profile": "Account" };

const BACK_ROUTES = [
  { match: (p) => /^\/history\/.+/.test(p), fallback: () => "/history" },
  {
    match: (p) => p === "/success",
    fallback: (search) => {
      const from = new URLSearchParams(search).get("from");
      return from === "airtime" ? "/buy-airtime" : from === "data" ? "/buy-data" : "/dashboard";
    },
  },
  { match: (p) => p === "/settings", fallback: () => "/profile" },
  // Every other dashboard page (Wallet, Buy Data, Buy Airtime, Transactions,
  // Profile…) can go back too; only the dashboard home shows the greeting.
  { match: (p) => p !== "/dashboard", fallback: () => "/dashboard" },
];

function BackButton({ previous, fallbackUrl }) {
  const router = useRouter();
  const target = previous || fallbackUrl;
  // Navigate straight to the named page. (window.history.back() can drift
  // from what the label says — e.g. after re-opening the same page or a
  // query-only change adds browser entries the trail doesn't — and then
  // appears to "do nothing".) Arriving at the previous trail entry pops the
  // current page off the trail (see lib/navHistory.recordVisit).
  const goBack = () => router.push(target);
  const label = labelFor(target);
  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={`Back to ${label}`}
      className="focus-ring press group -ml-0.5 flex min-w-0 items-center gap-2.5 rounded-2xl pr-2 text-left"
    >
      <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-ink-700 shadow-[0_1px_2px_rgb(15_23_42/0.06)] transition-all duration-200 group-hover:-translate-x-0.5 group-hover:border-cyan-300 group-hover:text-cyan-700">
        <ChevronLeft size={20} strokeWidth={2.25} aria-hidden="true" />
      </span>
      <span className="hidden min-w-0 leading-tight lg:block">
        <span className="block text-[11px] font-medium text-ink-500 sm:text-xs">Back to</span>
        <span className="block truncate font-display text-[15px] font-extrabold text-ink-900 sm:text-base">{label}</span>
      </span>
    </button>
  );
}

const isActive = (href, pathname) =>
  href === pathname || (href !== "/dashboard" && pathname.startsWith(`${href}/`));

const ADMIN_ITEM = { href: "/admin", label: "Business", icon: BarChart3 };

function NavList({ pathname, onNavigate, isAdmin }) {
  const items = isAdmin ? [...NAV_ITEMS, ADMIN_ITEM] : NAV_ITEMS;
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const active = isActive(item.href, pathname);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`focus-ring group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                active ? "bg-cyan-50 text-cyan-800" : "text-ink-600 hover:bg-slate-100 hover:text-ink-900"
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute inset-y-2 left-0 w-[3px] rounded-full bg-cyan-500 transition-opacity duration-200 ${
                  active ? "opacity-100" : "opacity-0"
                }`}
              />
              <item.icon
                size={19}
                aria-hidden="true"
                className={active ? "text-cyan-600" : "text-ink-400 group-hover:text-ink-600"}
              />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function DashboardShell({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { logout, busy: loggingOut, error: logoutError } = useLogout();

  // Signed-out visitors go to login — except while a deliberate logout is
  // navigating them to the homepage.
  useEffect(() => {
    if (!loading && !user && !loggingOut) router.replace("/login");
    // New accounts confirm their email before using the dashboard.
    if (!loading && user && user.needsEmailVerification) router.replace("/verify-email");
  }, [user, loading, loggingOut, router]);

  // Track the in-app trail so "Back" returns to the real previous page.
  // (Effects run in order: the reset happens once, before the first record.)
  useEffect(() => {
    resetTrail();
  }, []);
  const [previousUrl, setPreviousUrl] = useState(null);
  const [currentSearch, setCurrentSearch] = useState("");
  useEffect(() => {
    const url = window.location.pathname + window.location.search;
    setCurrentSearch(window.location.search);
    setPreviousUrl(recordVisit(url));
  }, [pathname]);

  // Maintenance mode (set on the server): customers see a notice instead of
  // the app; the admin keeps full access with a reminder banner.
  const [maintenance, setMaintenance] = useState(null);
  useEffect(() => {
    let active = true;
    getAppConfig()
      .then((c) => active && setMaintenance(c?.maintenance || null))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  // "Good morning / afternoon / evening" in Lagos time, set after mount.
  const [greeting, setGreeting] = useState("Welcome back,");
  useEffect(() => {
    try {
      const hour = Number(
        new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Lagos" }).format(new Date())
      );
      setGreeting(isChristmasSeason() ? "Merry Christmas" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
    } catch {
      // keep "Welcome back,"
    }
  }, [pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <BackgroundGradient />
        <LoadingSpinner label="Loading your dashboard..." />
      </div>
    );
  }

  if (!user || user.needsEmailVerification) return null;
  if (maintenance && user.role !== "admin") return <MaintenanceScreen name={user.name} />;

  const tabTitle = TAB_TITLES[pathname];
  const back = BACK_ROUTES.find((r) => r.match(pathname));
  const firstName = (user.name || "").split(" ")[0] || "there";
  const openLogout = () => logout();

  return (
    <div className="app-skin flex min-h-screen bg-slate-50">

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/70 bg-white/85 backdrop-blur-xl lg:flex">
        <div className="flex h-16 items-center border-b border-slate-100 px-5">
          <Link href="/dashboard" className="focus-ring rounded-lg" aria-label="EscriptPay dashboard">
            <Logo size={30} />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Dashboard">
          <NavList pathname={pathname} isAdmin={user.role === "admin"} />
        </nav>

        <div className="space-y-1 border-t border-slate-100 p-3">
          <div className="flex items-center gap-3 rounded-xl px-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-500 text-xs font-bold brand-contrast">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-800">{user.name}</p>
              <p className="truncate text-xs text-ink-500">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={openLogout}
            disabled={loggingOut}
            className="focus-ring mt-1 flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
          >
            <span className="logout-icon flex h-8 w-8 items-center justify-center rounded-lg">
              <LogOut size={16} aria-hidden="true" />
            </span>
            {loggingOut ? "Logging out…" : "Log out"}
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* No backdrop-filter on phones: it would become the containing block for
            the fixed-position menus and backdrops opened from this header. */}
        <header className="sticky top-[var(--top-inset)] z-40 border-b border-transparent bg-slate-50 lg:border-slate-200/70 lg:bg-white/85 lg:backdrop-blur-xl before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-[var(--top-inset)] before:bg-inherit before:content-['']">
          <div className="relative flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:h-16 lg:px-8">
            <div className="flex min-w-0 items-center">
              {tabTitle ? (
                <>
                  <span aria-hidden="true" className="text-[24px] font-bold tracking-[-0.01em] text-ink-900 lg:hidden">{tabTitle}</span>
                  <span className="hidden lg:block">
                    <BackButton previous={previousUrl} fallbackUrl="/dashboard" />
                  </span>
                </>
              ) : back ? (
                <>
                  <BackButton previous={previousUrl} fallbackUrl={back.fallback(currentSearch)} />
                  <span className="pointer-events-none absolute inset-x-0 text-center text-[17px] font-semibold text-ink-900 lg:hidden">
                    {labelFor(pathname)}
                  </span>
                </>
              ) : (
                <Link href="/dashboard" className="focus-ring flex min-w-0 items-center gap-2.5 rounded-2xl pr-2" aria-label="Dashboard home">
                  <span className="shrink-0 rounded-xl shadow-[0_8px_18px_-8px_rgb(124_58_237/0.7)] lg:hidden">
                    <Logo size={38} withWordmark={false} />
                  </span>
                  <span className="min-w-0 leading-tight">
                    <span className="block text-[11px] font-medium text-ink-500 sm:text-xs">{greeting}</span>
                    <span className="block truncate font-display text-[15px] font-extrabold text-ink-900 sm:text-base">
                      {firstName}
                    </span>
                  </span>
                </Link>
              )}
            </div>

            <div className="relative z-10 flex items-center gap-1 sm:gap-1.5">
              {/* The dashboard and wallet page already show the balance large. */}
              {!["/dashboard", "/wallet"].includes(pathname) && <WalletPill className="mr-0.5 hidden sm:mr-1 lg:flex" />}
              {pathname === "/dashboard" ? <ThemeSwitch className="mr-1" /> : <ThemeToggle className="hidden lg:inline-flex" />}
              <NotificationBell />
              <a
                href={`mailto:${BUSINESS.supportEmail}?subject=${encodeURIComponent("EscriptPay help")}`}
                aria-label="Help"
                className={`focus-ring icon-btn order-first rounded-full ${back || tabTitle ? "hidden lg:inline-flex" : ""}`}
              >
                <Headset size={22} strokeWidth={1.7} aria-hidden="true" />
              </a>
            </div>
          </div>
        </header>

        <main className={`flex-1 px-3 pt-5 sm:px-6 lg:px-8 lg:py-8 ${isFullScreen(pathname) ? "pb-0" : "pb-[calc(6rem+env(safe-area-inset-bottom))]"}`}>
          {/* Keyed by route: only the page content fades in on navigation —
              the sidebar and header stay put and never re-animate. */}
          {maintenance && (
            <p role="status" className="mx-auto mb-3 max-w-6xl rounded-2xl bg-[#fef3c7] px-4 py-2.5 text-[13px] font-semibold text-[#92400e]">
              Maintenance mode is on: customers see the &quot;back within 48 hours&quot; notice and can&apos;t buy or top up.
            </p>
          )}
          <div key={pathname} className="route-enter mx-auto max-w-6xl">
            {children}
          </div>
        </main>
      </div>

      {!isFullScreen(pathname) && <MobileTabBar pathname={pathname} />}

      <LogoutErrorToast message={logoutError} />
      {!maintenance && <WelcomeBackPopup />}
      <PushPrompt />
    </div>
  );
}
