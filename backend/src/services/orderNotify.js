// Tells the customer when a slow order settles, so nobody has to chase us:
//   - delivered: a push (only when it took a while; quick ones are seen on screen)
//   - refunded:  a push and an email (their money moved)
// Best effort: a failure here never affects the order or the refund.
const User = require("../models/User");
const { createPushService } = require("./push");
const { sendEmail } = require("./email");
const { config } = require("./index");
const { logEvent } = require("../utils/logger");

const push = createPushService({ logEvent });
const appUrl = () => String(config.appUrl || "").replace(/\/+$/, "");
const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG")}`;
const what = (tx) => (tx.type === "airtime" ? `${naira(tx.amount)} ${tx.network} airtime` : `${tx.network} ${tx.plan || "data"}`);
const orderUrl = (tx) => `${appUrl()}/success?ref=${encodeURIComponent(tx.transactionId)}`;

const SLOW_MS = 45 * 1000;

const notifyDelivered = async (tx) => {
  try {
    if (!tx || !tx.user || !tx.createdAt) return;
    const took = new Date(tx.deliveredAt || Date.now()).getTime() - new Date(tx.createdAt).getTime();
    if (took < SLOW_MS) return;
    await push.toUsers([String(tx.user)], {
      heading: "Delivered",
      text: `Your ${what(tx)} to ${tx.phone} went through.`,
      url: orderUrl(tx),
      topic: `order-${tx.transactionId}`,
    });
  } catch (error) {
    logEvent("notify.delivered_failed", { transactionId: tx && tx.transactionId, message: error && error.message });
  }
};

const notifyRefunded = async (tx) => {
  if (!tx || !tx.user) return;
  const amount = Number.isFinite(tx.paymentAmountKobo) ? tx.paymentAmountKobo / 100 : tx.amount;
  const text = `${naira(amount)} is back in your EscriptPay wallet. Your ${what(tx)} didn't go through, so we refunded you. You can try again anytime.`;
  await Promise.allSettled([
    push.toUsers([String(tx.user)], { heading: "Refunded to your wallet", text, url: orderUrl(tx), topic: `order-${tx.transactionId}` }),
    (async () => {
      const user = await User.findById(tx.user).select("name email").lean();
      if (!user || !user.email) return;
      const first = String(user.name || "").split(" ")[0] || "there";
      await sendEmail({
        to: user.email,
        subject: `${naira(amount)} refunded to your EscriptPay wallet`,
        text: `Hi ${first},\n\n${text}\n\nOrder: ${tx.transactionId}\n${orderUrl(tx)}\n\nEscriptPay`,
        html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#0f172a"><p>Hi ${first},</p><p>${text}</p><p style="color:#64748b">Order: ${tx.transactionId}</p><p><a href="${orderUrl(tx)}">View your order</a></p><p>EscriptPay</p></div>`,
      });
    })(),
  ]).then((results) => {
    results.forEach((r) => r.status === "rejected" && logEvent("notify.refunded_failed", { transactionId: tx.transactionId, message: r.reason && r.reason.message }));
  });
};

module.exports = { notifyDelivered, notifyRefunded };
