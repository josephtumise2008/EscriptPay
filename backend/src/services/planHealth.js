// Pauses a data plan that keeps failing, so customers only see plans that
// are going through. Run every minute by the cron sweep.
//
// A plan is paused for PLAN_PAUSE_MINUTES (default 60) when, within the last
// PLAN_FAIL_WINDOW_MINUTES (default 60), at least PLAN_FAIL_THRESHOLD
// (default 2) of its orders reached ClubKonnect and then failed or came back
// "Network Unresponsive" (201). Orders that never reached ClubKonnect (our
// connection) don't count. Only failures after the last pause count again.
// The owner gets an email for each pause.
const Plan = require("../models/Plan");
const Transaction = require("../models/Transaction");
const { config } = require("./index");
const { logEvent } = require("../utils/logger");

const minutes = (name, fallback) => {
  const n = Number(process.env[name]);
  return (Number.isFinite(n) && n > 0 ? n : fallback) * 60 * 1000;
};

const badOrderFilter = (since) => ({
  mode: config.paymentMode,
  type: "data",
  planId: { $exists: true, $ne: null },
  createdAt: { $gte: since },
  providerReference: { $exists: true, $nin: [null, ""] },
  $or: [{ providerStatusCode: "201" }, { status: "failed" }],
});

const pauseFailingPlans = async ({ now = new Date(), notify } = {}) => {
  const windowMs = minutes("PLAN_FAIL_WINDOW_MINUTES", 60);
  const pauseMs = minutes("PLAN_PAUSE_MINUTES", 60);
  const threshold = Math.max(1, Number(process.env.PLAN_FAIL_THRESHOLD) || 2);
  const since = new Date(now.getTime() - windowMs);

  const groups = await Transaction.aggregate([{ $match: badOrderFilter(since) }, { $group: { _id: "$planId", count: { $sum: 1 } } }]);
  const paused = [];
  for (const g of groups) {
    if (g.count < threshold) continue;
    const plan = await Plan.findById(g._id);
    if (!plan || plan.active === false || plan.isPaused(now)) continue;
    const from = plan.pausedAt && plan.pausedAt > since ? plan.pausedAt : since;
    const count = await Transaction.countDocuments({ ...badOrderFilter(from), planId: plan._id });
    if (count < threshold) continue;
    const until = new Date(now.getTime() + pauseMs);
    const reason = `${count} failed or unresponsive orders in the last ${Math.round(windowMs / 60000)} min`;
    const updated = await Plan.findOneAndUpdate(
      { _id: plan._id, $or: [{ pausedUntil: { $exists: false } }, { pausedUntil: null }, { pausedUntil: { $lte: now } }] },
      { $set: { pausedUntil: until, pausedAt: now, pauseReason: reason } },
      { returnDocument: "after" }
    );
    if (!updated) continue;
    paused.push(updated);
    logEvent("plan.paused", { planId: String(plan._id), network: plan.network, name: plan.name, count });
  }

  if (paused.length) {
    const send = notify || require("./alerts").sendToOwner;
    await Promise.resolve(
      send(
        `EscriptPay: ${paused.length} plan${paused.length === 1 ? "" : "s"} paused for failing`,
        [
          ...paused.map((p) => `${p.network} ${p.name}: hidden from Buy Data until ${p.pausedUntil.toISOString()} (${p.pauseReason}).`),
          "Customers can still buy every other plan. The plan comes back by itself when the pause ends.",
        ]
      )
    ).catch((error) => logEvent("plan.pause_notify_failed", { message: error && error.message }));
  }
  return paused.length;
};

module.exports = { pauseFailingPlans };
