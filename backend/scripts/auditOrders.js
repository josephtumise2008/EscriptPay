// Read-only money check: was anything sent to ClubKonnect that EscriptPay
// didn't sell, and does every wallet add up?
//
//   npm run audit:orders -- --db atlas --days 7
//
// Prints, for the last N days (Lagos time):
//   1. every order EscriptPay sent to ClubKonnect (with ClubKonnect's order
//      number, the phone/meter, what it cost you and who bought it), and
//      the totals. A ClubKonnect debit whose order number is NOT in this
//      list did not come from EscriptPay's checkout.
//   2. orders you placed yourself from the Business page ("owner")
//   3. every wallet whose balance doesn't match its own history
//   4. wallet-paid orders with no matching wallet payment
// It also saves list 1 as a CSV in .local/ (not committed) so you can
// compare it with ClubKonnect's transaction history line by line.
// Changes nothing.
const fs = require("fs");
const path = require("path");
const { option } = require("./lib/privateEnv");
const { connect } = require("./lib/db");

const naira = (kobo) => `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const when = (d) =>
  new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }).format(new Date(d));
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

// Everything printed is also saved to .local/audit-report-<date>.txt.
const reportLines = [];
const print = console.log.bind(console);
console.log = (...args) => {
  reportLines.push(args.join(" "));
  print(...args);
};

const run = async () => {
  const days = Math.min(120, Math.max(1, parseInt(option("days") || "7", 10)));
  const mongoose = await connect(option("db"));
  const Transaction = require("../src/models/Transaction");
  const WalletEntry = require("../src/models/WalletEntry");
  const User = require("../src/models/User");
  const mode = "live";
  const since = new Date(Date.now() - days * 86400000);

  console.log(`\nDatabase: ${mongoose.connection.name}   mode: ${mode}   last ${days} day(s) since ${when(since)}\n`);

  // 1. Everything that reached ClubKonnect.
  const sent = await Transaction.find({
    mode,
    createdAt: { $gte: since },
    $or: [{ providerReference: { $exists: true, $nin: [null, ""] } }, { fulfillmentStartedAt: { $exists: true } }, { paymentStatus: "successful" }],
  })
    .sort({ createdAt: 1 })
    .populate("user", "name email")
    .lean();

  const totals = { delivered: [0, 0], pending: [0, 0], failed: [0, 0] };
  console.log(`1. All orders (those with a CK order number reached ClubKonnect): ${sent.length}`);
  console.log("   date            our order               CK order     what                                   to               paid     cost     status      paid with  customer");
  for (const t of sent) {
    const bucket = t.status === "successful" ? "delivered" : t.status === "failed" ? "failed" : "pending";
    totals[bucket][0] += 1;
    totals[bucket][1] += t.costKobo || Math.round((t.amount || 0) * 100);
    const what = `${t.network || ""} ${t.type === "airtime" ? "airtime" : t.plan || t.type}`.slice(0, 38).padEnd(38);
    console.log(
      `   ${when(t.createdAt).padEnd(15)} ${String(t.transactionId).padEnd(23)} ${String(t.providerReference || "-").padEnd(12)} ${what} ${String(
        t.account || t.phone || ""
      ).padEnd(16)} ${naira(Math.round((t.amount || 0) * 100)).padEnd(8)} ${(t.costKobo ? naira(t.costKobo) : "?").padEnd(8)} ${bucket.padEnd(11)} ${String(
        t.paymentProvider || ""
      ).padEnd(10)} ${t.user ? t.user.email : "-"}`
    );
  }
  console.log(
    `\n   Delivered: ${totals.delivered[0]} orders, cost about ${naira(totals.delivered[1])}` +
      `\n   Still pending: ${totals.pending[0]} (${naira(totals.pending[1])})` +
      `\n   Failed/refunded: ${totals.failed[0]} (${naira(totals.failed[1])}, ClubKonnect should have returned these)` +
      `\n   (cost is what ClubKonnect charges you where we know it, otherwise the selling price)\n`
  );

  const dir = path.join(__dirname, "..", "..", ".local");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `clubkonnect-orders-${new Date().toISOString().slice(0, 10)}.csv`);
  const header = ["date (Lagos)", "our order", "clubkonnect order", "type", "network/provider", "plan", "to", "paid (NGN)", "cost (NGN)", "status", "paid with", "customer", "delivery", "failure reason", "error code", "supplier code", "attempts", "admin action"];
  const lines = sent.map((t) =>
    [
      when(t.createdAt),
      t.transactionId,
      t.providerReference || "",
      t.type,
      t.network,
      t.plan,
      t.account || t.phone,
      t.amount,
      t.costKobo ? t.costKobo / 100 : "",
      t.status,
      t.paymentProvider,
      t.user ? t.user.email : "",
      t.providerStatus,
      t.failureReason,
      t.purchaseErrorCode,
      t.providerStatusCode,
      t.fulfillmentAttempts,
      t.adminResolution ? t.adminResolution.action : "",
    ]
      .map(csvCell)
      .join(",")
  );
  fs.writeFileSync(file, [header.map(csvCell).join(","), ...lines].join("\n"));
  console.log(`   Saved for comparing: ${file}\n`);

  // 2. Owner orders.
  const owner = sent.filter((t) => t.paymentProvider === "owner");
  console.log(`2. Orders placed from the Business page (owner): ${owner.length}`);
  for (const t of owner) console.log(`   ${when(t.createdAt)}  ${t.transactionId}  ${t.network} ${t.plan || t.type}  ${t.phone}  ₦${t.amount}  ${t.status}`);
  console.log("");

  // 3. Wallets that don't add up.
  const ledger = await WalletEntry.aggregate([
    { $match: { mode, status: "successful" } },
    { $group: { _id: "$user", credit: { $sum: { $cond: [{ $eq: ["$direction", "credit"] }, "$amountKobo", 0] } }, debit: { $sum: { $cond: [{ $eq: ["$direction", "debit"] }, "$amountKobo", 0] } } } },
  ]);
  const byUser = new Map(ledger.map((l) => [String(l._id), l.credit - l.debit]));
  const users = await User.find({ $or: [{ [`walletBalances.${mode}`]: { $gt: 0 } }, { _id: { $in: ledger.map((l) => l._id) } }] }, { name: 1, email: 1, walletBalances: 1 }).lean();
  const mismatched = users.filter((u) => (u.walletBalances?.[mode] || 0) !== (byUser.get(String(u._id)) || 0));
  console.log(`3. Wallets checked: ${users.length}.  Not matching their own history: ${mismatched.length}`);
  for (const u of mismatched) {
    console.log(`   ${u.email}  balance ${naira(u.walletBalances?.[mode] || 0)}  but history adds up to ${naira(byUser.get(String(u._id)) || 0)}`);
  }
  console.log("");

  // 4. Wallet orders with no wallet payment.
  const walletOrders = sent.filter((t) => t.paymentProvider === "wallet");
  const paid = new Set(
    (await WalletEntry.find({ mode, kind: "purchase", direction: "debit", reference: { $in: walletOrders.map((t) => t.transactionId) } }, { reference: 1 }).lean()).map(
      (e) => e.reference
    )
  );
  const unpaid = walletOrders.filter((t) => !paid.has(t.transactionId));
  console.log(`4. Wallet-paid orders with no wallet payment found: ${unpaid.length}`);
  for (const t of unpaid) console.log(`   ${when(t.createdAt)}  ${t.transactionId}  ${t.phone}  ₦${t.amount}  ${t.user ? t.user.email : "-"}`);

  const reportFile = path.join(dir, `audit-report-${new Date().toISOString().slice(0, 10)}.txt`);
  fs.writeFileSync(reportFile, reportLines.join("\n"));
  print(`\nFull report saved: ${reportFile}`);
  console.log(
    "\nNext: open ClubKonnect's transaction history for the same days. Any ClubKonnect order number that isn't in list 1 did not come from EscriptPay.\n"
  );
  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error(`\nStopped: ${error.message}\n`);
  try {
    await require("mongoose").disconnect();
  } catch {}
  process.exit(1);
});
