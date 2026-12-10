import axios from "axios";

// Resolves the API base for the current environment.
//
// - Local development:  http://localhost:5001 (the Express dev server)
// - Production:         "" — same origin. The frontend and the backend share
//   one Vercel domain, so the browser calls `/api/...` on that domain and the
//   Vercel rewrite forwards it to the Express service.
//
// Endpoints below already include the `/api` prefix (e.g. `/api/plans`), so a
// base of `/api` would produce `/api/api/plans`. NEXT_PUBLIC_API_URL=/api is
// therefore normalized to a same-origin relative base.
const resolveApiBase = () => {
  const configured = (process.env.NEXT_PUBLIC_API_URL || "").trim();
  if (configured) {
    const trimmed = configured.replace(/\/+$/, "");
    return trimmed === "/api" ? "" : trimmed;
  }
  if (process.env.NODE_ENV === "production") return "";
  return "http://localhost:5001";
};

const resolvedBase = resolveApiBase();

// Relative bases only work in the browser. If this module ever executes while
// server-side rendering, resolve the base against the deployment origin.
export const API_BASE_URL =
  !resolvedBase && typeof window === "undefined" && process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : resolvedBase;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Normalizes any axios/network error into a safe, user-visible message.
export const errorMessage = (error, fallback = "Something went wrong. Please try again.") => {
  // No answer from our server at all: the customer's internet dropped.
  if (error && !error.response && (error.code === "ERR_NETWORK" || error.code === "ECONNABORTED" || error.message === "Network Error")) {
    return "Poor internet connection. Check your network and try again. If money left your wallet, see History: orders that don't go through are refunded automatically.";
  }
  return error?.response?.data?.message || error?.message || fallback;
};

// Plans & networks (read-only catalog from MongoDB)
export const getPlans = async () => {
  const { data } = await api.get("/api/plans");
  return data.plans;
};

export const getPlanById = async (id) => {
  const { data } = await api.get(`/api/plans/${id}`);
  return data.plan;
};

export const getNetworks = async () => {
  const { data } = await api.get("/api/networks");
  return data.networks;
};

// Auth (httpOnly cookie session)
export const signup = async (payload) => {
  const { data } = await api.post("/api/auth/signup", payload);
  return data;
};

export const login = async (email, password) => {
  const { data } = await api.post("/api/auth/login", { email, password });
  return data;
};

export const logout = async () => {
  const { data } = await api.post("/api/auth/logout");
  return data;
};

export const me = async () => {
  const { data } = await api.get("/api/auth/me");
  return data;
};

export const updateProfile = async (patch) => {
  const { data } = await api.put("/api/auth/me", patch);
  return data;
};

export const changePassword = async (currentPassword, newPassword) => {
  const { data } = await api.post("/api/auth/change-password", {
    currentPassword,
    newPassword,
  });
  return data;
};

// Password reset. forgotPassword always resolves with the same generic
// message whether or not the account exists (no enumeration).
export const forgotPassword = async (email) => {
  const { data } = await api.post("/api/auth/forgot-password", { email });
  return data;
};

// Email verification (6-digit code).
export const sendEmailCode = async () => {
  const { data } = await api.post("/api/auth/verify-email/send", {});
  return data;
};

export const verifyEmailCode = async (code) => {
  const { data } = await api.post("/api/auth/verify-email", { code });
  return data;
};

export const resetPassword = async (token, password) => {
  const { data } = await api.post("/api/auth/reset-password", { token, password });
  return data;
};

// Transactions
// Optional query params (all server-side): status, type, network, q,
// from, to, page, limit.
export const getTransactions = async (params = {}) => {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v !== undefined && v !== null)
  );
  const { data } = await api.get("/api/transactions", { params: clean });
  return data;
};

export const getTransaction = async (id) => {
  const { data } = await api.get(`/api/transactions/${id}`);
  return data;
};

// Data purchase. Sends only the planId + phone; the backend reads
// price/plan/network from MongoDB, so frontend values can never override the
// real amount. Resolves to { transaction, checkoutUrl? } — when checkoutUrl is
// present the customer must pay on Paystack before anything is delivered.
// payWith: "wallet" pays from the wallet balance (no checkout); anything else
// uses the configured payment provider.
export const createDataTransaction = async ({ planId, phone, clientReference, payWith }) => {
  const { data } = await api.post("/api/transactions/data", {
    planId,
    phone,
    clientReference,
    payWith,
  });
  return data;
};

// Original name, kept for existing callers.
export const createTestTransaction = createDataTransaction;

// Asks the backend to verify a payment with Paystack after the checkout
// redirect. The redirect itself is never treated as proof of payment.
export const verifyPayment = async (reference) => {
  const { data } = await api.post("/api/transactions/verify", { reference });
  return data;
};

// Public, non-secret runtime mode (test/live) from the backend.
// Daily gift box.
export const getGiftBox = async () => {
  const { data } = await api.get("/api/gifts/today");
  return data.gift;
};

export const openGiftBox = async () => {
  const { data } = await api.post("/api/gifts/open", {});
  return data.gift;
};

export const getAppConfig = async () => {
  const { data } = await api.get("/api/config");
  return data.config;
};

// Airtime purchase. Sends network + amount + phone; the backend re-validates
// the network and amount range server-side. Same response shape as data.
// Cable TV, electricity, exam PINs
export const getBillsCatalog = async () => {
  const { data } = await api.get("/api/bills/catalog");
  return data.catalog;
};

// -> { name } of the smartcard / meter / JAMB profile owner
export const verifyBillAccount = async ({ service, provider, account, meterType }) => {
  const { data } = await api.post("/api/bills/verify", { service, provider, account, meterType });
  return data;
};

export const createBillTransaction = async (body) => {
  const { data } = await api.post("/api/transactions/bill", body);
  return data;
};

export const createAirtimeTransaction = async ({ network, amount, phone, clientReference, payWith }) => {
  const { data } = await api.post("/api/transactions/airtime", {
    network,
    amount,
    phone,
    clientReference,
    payWith,
  });
  return data;
};

// Saved and recent numbers for quick top-ups.
export const getNumbers = async () => {
  const { data } = await api.get("/api/numbers");
  return { saved: data.saved || [], recent: data.recent || [] };
};

export const saveNumber = async ({ phone, label, network }) => {
  const { data } = await api.post("/api/numbers", { phone, label, network });
  return data.saved || [];
};

export const removeNumber = async (phone) => {
  const { data } = await api.delete(`/api/numbers/${encodeURIComponent(phone)}`);
  return data.saved || [];
};

// Referrals ("Invite & earn").
export const getReferrals = async () => {
  const { data } = await api.get("/api/referrals");
  return data.referrals;
};

// Wallet. Balances are computed and changed only by the server.
export const getWallet = async (params = {}) => {
  const { data } = await api.get("/api/wallet", { params });
  return data;
};

// Rewards tab: gift cashback + invite rewards earned.
export const getRewards = async () => {
  const { data } = await api.get("/api/wallet/rewards");
  return data.rewards;
};

export const getWalletBalance = async () => {
  const { data } = await api.get("/api/wallet/balance");
  return data.wallet;
};

// Resolves to { entry, wallet, checkoutUrl? } — with Paystack enabled the
// customer pays on checkout and the wallet is credited after verification.
// method: "checkout" (Paystack page: OPay/bank app, transfer, USSD, card) or
// "saved_card" (charges the saved card, no page). saveCard: remember the card
// if they pay by card on checkout.
export const fundWallet = async ({ amount, clientReference, method, saveCard }) => {
  const { data } = await api.post("/api/wallet/fund", { amount, clientReference, method, saveCard });
  return data;
};

export const removeSavedCard = async () => {
  const { data } = await api.delete("/api/wallet/card");
  return data;
};

// Personal bank account number for funding the wallet by transfer.
export const getWalletAccount = async () => {
  const { data } = await api.get("/api/wallet/account");
  return { enabled: data.enabled === true, account: data.account || null };
};

export const createWalletAccount = async () => {
  const { data } = await api.post("/api/wallet/account", {}, { timeout: 30000 });
  return { enabled: data.enabled === true, account: data.account || null };
};

export const getFundingQuote = async (amount) => {
  const { data } = await api.get("/api/wallet/quote", { params: { amount } });
  return data.quote;
};

export const verifyWalletFunding = async (reference) => {
  const { data } = await api.post("/api/wallet/verify", { reference });
  return data;
};

// Admin: buy data/airtime for yourself, paid from the ClubKonnect balance.
export const getSelfOrderInfo = async () => {
  const { data } = await api.get("/api/admin/self-order");
  return data;
};

export const createSelfOrder = async (body) => {
  const { data } = await api.post("/api/admin/self-order", body, { timeout: 45000 });
  return data.order;
};

// Website contact form. `website` is a hidden honeypot (left empty by people).
export const sendContactMessage = async ({ name, email, message, website = "" }) => {
  const { data } = await api.post("/api/contact", { name, email, message, website });
  return data;
};

// Admin (owner only; the server checks the role).
export const getAdminOverview = async (days = 30) => {
  const { data } = await api.get("/api/admin/overview", { params: { days } });
  return data;
};

export const getAdminCustomer = async (q) => {
  const { data } = await api.get("/api/admin/customers", { params: { q } });
  return data.customers || [];
};

export const resolveAdminTransaction = async (id, action, note = "") => {
  const { data } = await api.post(`/api/admin/transactions/${id}/resolve`, { action, note });
  return data;
};

export const updateAdminMessage = async (id, status) => {
  const { data } = await api.post(`/api/admin/messages/${id}`, { status });
  return data;
};

export default api;