// Admin-only business overview: sales, costs, profit, orders needing a
// person, supplier balance and contact messages. Routes are protected by
// requireAuth + requireAdmin (role stored in the database).
const mongoose = require("mongoose");
const Transaction = require("../models/Transaction");
const User = require("../models/User");
const ContactMessage = require("../models/ContactMessage");
const WalletEntry = require("../models/WalletEntry");
const { vtu, config } = require("../services");
const { providerFee } = require("../services/walletFee");
const { logEvent } = require("../utils/logger");
const wallet = require("../services/wallet");
const { validateNigerianPhone } = require("../utils/validators");

const LAGOS_OFFSET_MS = 60 * 60 * 1000; // WAT = UTC+1, no daylight saving
const dayKey = (date) => new Date(new Date(date).getTime() + LAGOS_OFFSET_MS).toISOString().slice(0, 10);
const startOfLagosDay = (daysAgo) => {
  const now = new Date(Date.now() + LAGOS_OFFSET_MS);
  now.setUTCHours(0, 0, 0, 0);
  return new Date(now.getTime() - daysAgo * 86400000 - LAGOS_OFFSET_MS);
};

// GET /api/admin/overview?days=30
const overview = async (req, res) => {
  try {
    await require("../services/orderStatus").refreshStaleOrders({}, { limit: 20, budgetMs: 3000 }).catch(() => {});
    const days = Math.min(90, Math.max(1, parseInt(req.query.days, 10) || 30));
    const since = startOfLagosDay(days - 1);
    const mode = config.paymentMode;

    // Orders the owner bought for himself (paid from the supplier balance)
    // are not sales.
    const delivered = await Transaction.find({ mode, status: "successful", paymentProvider: { $ne: "owner" }, createdAt: { $gte: since } })
      .select("amount paymentAmountKobo paymentProvider costKobo costSource type createdAt")
      .lean();

    const fee = { percent: 1.5, flatKobo: 10000, flatThresholdKobo: 250000, capKobo: 200000, ...(config.walletFee || {}) };
    const byDay = {};
    for (let i = days - 1; i >= 0; i -= 1) byDay[dayKey(startOfLagosDay(i))] = { sales: 0, cost: 0, fees: 0, referrals: 0, gifts: 0, profit: 0, orders: 0 };
    const totals = { sales: 0, cost: 0, fees: 0, referrals: 0, referralCount: 0, gifts: 0, giftCount: 0, profit: 0, orders: 0, data: 0, airtime: 0, cable: 0, electricity: 0, exam: 0, unknownCost: 0 };

    for (const tx of delivered) {
      const salesK = tx.paymentAmountKobo || Math.round(tx.amount * 100);
      const costK = Number.isFinite(tx.costKobo) ? tx.costKobo : null;
      // Card orders: we pay the processor's fee. Wallet orders: the fee was
      // on the top-up (counted below).
      const feeK = tx.paymentProvider === "paystack" ? providerFee(salesK, fee) : 0;
      const profitK = costK === null ? 0 : salesK - costK - feeK;
      const d = byDay[dayKey(tx.createdAt)];
      for (const bucket of [totals, d].filter(Boolean)) {
        bucket.sales += salesK;
        bucket.cost += costK || 0;
        bucket.fees += feeK;
        bucket.profit += profitK;
        bucket.orders += 1;
      }
      totals[tx.type] = (totals[tx.type] || 0) + 1;
      if (costK === null) totals.unknownCost += 1;
    }

    // Card top-ups: whatever part of the processor's fee the customer didn't
    // pay (all of it when the top-up fee is switched off) is our cost.
    const fundings = await WalletEntry.find({ mode, kind: "funding", status: "successful", paymentProvider: "paystack", createdAt: { $gte: since } })
      .select("amountKobo chargedKobo feeKobo payVia createdAt")
      .lean();
    for (const f of fundings) {
      const chargedK = f.chargedKobo || f.amountKobo;
      // Transfers into a customer's own account number: Paystack charges 1%,
      // capped at ₦300. Checkout and saved-card top-ups use the card price.
      const gatewayK = f.payVia === "transfer" ? Math.min(Math.round(chargedK * 0.01), 30000) : providerFee(chargedK, fee);
      const absorbedK = Math.max(0, gatewayK - (f.feeKobo || 0));
      if (!absorbedK) continue;
      const d = byDay[dayKey(f.createdAt)];
      for (const bucket of [totals, d].filter(Boolean)) {
        bucket.fees += absorbedK;
        bucket.profit -= absorbedK;
      }
    }

    // Referral rewards paid into inviters' wallets are a marketing cost.
    const rewards = await WalletEntry.find({ mode, kind: "referral", status: "successful", createdAt: { $gte: since } })
      .select("amountKobo createdAt")
      .lean();
    for (const r of rewards) {
      const d = byDay[dayKey(r.createdAt)];
      for (const bucket of [totals, d].filter(Boolean)) {
        bucket.referrals += r.amountKobo;
        bucket.profit -= r.amountKobo;
      }
      totals.referralCount += 1;
    }

    // Daily gift box cashback is a marketing cost too.
    const giftCredits = await WalletEntry.find({ mode, kind: "gift", status: "successful", createdAt: { $gte: since } })
      .select("amountKobo createdAt")
      .lean();
    for (const g of giftCredits) {
      const d = byDay[dayKey(g.createdAt)];
      for (const bucket of [totals, d].filter(Boolean)) {
        bucket.gifts += g.amountKobo;
        bucket.profit -= g.amountKobo;
      }
      totals.giftCount += 1;
    }

    const toNaira = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ["orders", "data", "airtime", "cable", "electricity", "exam", "unknownCost", "referralCount", "giftCount"].includes(k) ? v : v / 100]));

    const [needsReview, pending, walletAgg, newMessages, failedRecent, blockedFundings] = await Promise.all([
      Transaction.find({ mode, needsReview: true }).sort({ updatedAt: -1 }).limit(50).populate("user", "name email").lean(),
      Transaction.countDocuments({ mode, status: "pending" }),
      User.aggregate([{ $group: { _id: null, total: { $sum: `$walletBalances.${mode}` } } }]),
      ContactMessage.find({ status: "new" }).sort({ createdAt: -1 }).limit(30).lean(),
      Transaction.countDocuments({ mode, status: "failed", createdAt: { $gte: since } }),
      // Wallet top-ups that were paid but not credited (foreign card, amount
      // mismatch). Read-only here: refunds happen in Paystack.
      WalletEntry.find({ mode, kind: "funding", needsReview: true }).sort({ updatedAt: -1 }).limit(20).populate("user", "name email").lean(),
    ]);
    const walletLiability = walletAgg[0] ? walletAgg[0].total / 100 : 0;

    let supplier = { name: vtu.name, simulated: vtu.simulated === true, balance: null };
    if (typeof vtu.getBalance === "function") {
      try {
        supplier.balance = (await vtu.getBalance()).balance;
      } catch (error) {
        supplier.error = "Could not check the supplier balance right now.";
        logEvent("admin.supplier_balance_error", { code: error && error.code });
      }
    }

    return res.json({
      success: true,
      mode,
      days,
      totals: toNaira(totals),
      series: Object.entries(byDay).map(([date, v]) => ({ date, ...toNaira(v) })),
      counts: { pending, failed: failedRecent, needsReview: needsReview.length, newMessages: newMessages.length },
      walletLiability,
      supplier,
      needsReview: needsReview.map((t) => ({
        id: String(t._id),
        transactionId: t.transactionId,
        type: t.type,
        network: t.network,
        plan: t.plan,
        phone: t.phone,
        amount: t.amount,
        paymentProvider: t.paymentProvider,
        paymentStatus: t.paymentStatus,
        providerStatus: t.providerStatus,
        providerStatusCode: t.providerStatusCode || null,
        failureReason: t.failureReason || null,
        cardCountry: t.cardCountry || null,
        refundStatus: t.refundStatus || null,
        customer: t.user ? { name: t.user.name, email: t.user.email } : null,
        createdAt: t.createdAt,
      })),
      blockedFundings: blockedFundings.map((e) => ({
        id: String(e._id),
        reference: e.reference,
        amount: (e.chargedKobo || e.amountKobo) / 100,
        failureReason: e.failureReason || null,
        cardCountry: e.cardCountry || null,
        refundStatus: e.refundStatus || null,
        customer: e.user ? { name: e.user.name, email: e.user.email } : null,
        createdAt: e.createdAt,
      })),
      messages: newMessages.map((m) => ({ id: String(m._id), name: m.name, email: m.email, message: m.message, createdAt: m.createdAt })),
    });
  } catch (error) {
    logEvent("admin.overview_error", { message: error && error.message });
    return res.status(500).json({ success: false, message: "Could not load the overview." });
  }
};

// POST /api/admin/transactions/:id/resolve { action, note }
//   refunded  — you refunded the customer (e.g. from the Paystack dashboard)
//   delivered — you confirmed with the supplier that it was delivered
//   dismissed — nothing to do
const resolveTransaction = async (req, res) => {
  const { id } = req.params;
  const action = (req.body || {}).action;
  const note = typeof (req.body || {}).note === "string" ? req.body.note.trim().slice(0, 300) : "";
  if (!mongoose.isValidObjectId(id) || !["refunded", "delivered", "dismissed"].includes(action)) {
    return res.status(400).json({ success: false, message: "Choose refunded, delivered or dismissed." });
  }
  const adminResolution = { action, note, at: new Date(), by: req.userId };

  // Wallet orders: "refunded" means put the money back in the customer's
  // wallet now. The refund is keyed to the order, so it can't happen twice.
  if (action === "refunded") {
    const current = await Transaction.findOne({ _id: id, needsReview: true }).lean();
    if (!current) return res.status(404).json({ success: false, message: "That order no longer needs review." });
    if (current.paymentProvider === "wallet") {
      const failed = await Transaction.findOneAndUpdate(
        { _id: id, needsReview: true, providerStatus: { $ne: "successful" } },
        { $set: { providerStatus: "failed", status: "failed", failureReason: "refunded_by_admin" } },
        { returnDocument: "after" }
      );
      if (!failed) return res.status(409).json({ success: false, message: "This order was delivered, so it can't be refunded." });
      const refund = await wallet.refundOrder(failed);
      if (!["refunded", "already_refunded"].includes(refund.outcome)) {
        return res.status(500).json({ success: false, message: "The refund didn't go through. Try again." });
      }
      await Transaction.updateOne(
        { _id: id },
        { $set: { needsReview: Boolean(refund.tx && refund.tx.needsReview), adminResolution, failureReason: "refunded_by_admin" } }
      );
      if (refund.outcome === "refunded") require("../services/orderNotify").notifyRefunded(refund.tx || failed);
      logEvent("admin.resolved", { transactionId: failed.transactionId, action, wallet: refund.outcome });
      return res.json({ success: true, refundedToWallet: true });
    }
  }

  const set = {
    needsReview: false,
    adminResolution,
  };
  if (action === "delivered") Object.assign(set, { status: "successful", providerStatus: "successful", deliveredAt: new Date() });
  if (action === "refunded") Object.assign(set, { status: "failed", failureReason: "refunded_by_admin" });

  const tx = await Transaction.findOneAndUpdate({ _id: id, needsReview: true }, { $set: set }, { returnDocument: "after" });
  if (!tx) return res.status(404).json({ success: false, message: "That order no longer needs review." });
  logEvent("admin.resolved", { transactionId: tx.transactionId, action });
  return res.json({ success: true });
};

// POST /api/admin/messages/:id { status: "read" | "replied" }
const updateMessage = async (req, res) => {
  const { id } = req.params;
  const status = (req.body || {}).status;
  if (!mongoose.isValidObjectId(id) || !["read", "replied"].includes(status)) {
    return res.status(400).json({ success: false, message: "Invalid request." });
  }
  const updated = await ContactMessage.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: "after" });
  if (!updated) return res.status(404).json({ success: false, message: "Message not found." });
  return res.json({ success: true });
};

// GET /api/admin/customers?q=<email or phone>
// Read-only: one customer's wallet balance, wallet history and latest orders.
const findCustomer = async (req, res) => {
  const q = String((req.query || {}).q || "").trim().slice(0, 120);
  if (!q) return res.status(400).json({ success: false, message: "Type an email or phone number." });
  const mode = config.paymentMode;
  let filter;
  if (q.includes("@")) {
    filter = { email: q.toLowerCase() };
  } else {
    const phone = validateNigerianPhone(q);
    if (!phone.valid) return res.status(400).json({ success: false, message: "Enter a full email or an 11-digit phone number." });
    const local = "0" + phone.normalized.slice(4);
    filter = { phone: { $in: [phone.normalized, local, phone.normalized.slice(1)] } };
  }
  const users = await User.find(filter).select("name email phone createdAt walletBalances").limit(5).lean();
  if (!users.length) return res.status(404).json({ success: false, message: "No customer with that email or phone." });

  const customers = await Promise.all(
    users.map(async (u) => {
      const [entries, orders] = await Promise.all([
        WalletEntry.find({ user: u._id, mode }).sort({ createdAt: -1 }).limit(20).lean(),
        Transaction.find({ user: u._id, mode }).sort({ createdAt: -1 }).limit(10).lean(),
      ]);
      return {
        id: String(u._id),
        name: u.name,
        email: u.email,
        phone: u.phone,
        joinedAt: u.createdAt,
        balance: ((u.walletBalances && u.walletBalances[mode]) || 0) / 100,
        entries: entries.map((e) => ({
          reference: e.reference,
          kind: e.kind,
          direction: e.direction,
          amount: (e.amountKobo || 0) / 100,
          status: e.status,
          description: e.description || "",
          balanceAfter: Number.isFinite(e.balanceAfterKobo) ? e.balanceAfterKobo / 100 : null,
          createdAt: e.createdAt,
        })),
        orders: orders.map((t) => ({
          transactionId: t.transactionId,
          type: t.type,
          network: t.network,
          plan: t.plan,
          phone: t.phone,
          amount: t.amount,
          status: t.status,
          providerStatus: t.providerStatus,
          paymentProvider: t.paymentProvider,
          createdAt: t.createdAt,
        })),
      };
    })
  );
  return res.json({ success: true, customers });
};

module.exports = { overview, resolveTransaction, updateMessage, findCustomer };
