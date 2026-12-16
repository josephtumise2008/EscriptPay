// Integration: plans that keep failing are paused, hidden and can't be bought.
const test = require("node:test");
const assert = require("node:assert/strict");
const { getTestMongoUri, SKIP_REASON, connectTestDb, cleanupTestDb } = require("../helpers/testDb");

const uri = getTestMongoUri();
const skip = uri ? false : SKIP_REASON;

process.env.NODE_ENV = "test";
process.env.MONGO_URI = uri || "mongodb://127.0.0.1:1/unused_test";
process.env.JWT_SECRET = "integration-jwt-secret";
process.env.PAYMENT_SERVICE = "test";
process.env.VTU_SERVICE = "test";
process.env.TEST_PAYMENT_DELAY_MS = "0";
process.env.TEST_VTU_DELAY_MS = "0";

const mongoose = require("mongoose");
const app = require("../../src/server");
const connectDB = require("../../src/config/db");
const Plan = require("../../src/models/Plan");
const Transaction = require("../../src/models/Transaction");
const User = require("../../src/models/User");
const { config } = require("../../src/services");
const { pauseFailingPlans } = require("../../src/services/planHealth");
const { startServer, createClient } = require("../helpers/server");

let srv;

test.before(async () => {
  if (skip) return;
  await connectTestDb(connectDB);
  await mongoose.connection.dropDatabase();
  await Promise.all([Transaction.syncIndexes(), Plan.syncIndexes(), User.syncIndexes()]);
  srv = await startServer(app);
});

test.after(async () => {
  if (skip) return;
  await cleanupTestDb(mongoose, srv);
});

const order = (plan, user, n, extra) =>
  Transaction.create({
    user,
    transactionId: `ESCP-20261216-PH${n}`,
    type: "data",
    network: plan.network,
    plan: plan.name,
    planId: plan._id,
    phone: "+2348074629560",
    amount: plan.price,
    status: "pending",
    paymentStatus: "successful",
    providerStatus: "processing",
    mode: config.paymentMode,
    paymentProvider: "wallet",
    providerReference: `67228${n}`,
    ...extra,
  });

test("a plan with two failed/unresponsive orders is paused, hidden and refused; others are not", { skip }, async () => {
  const c = createClient(srv.baseUrl);
  const res = await c.post("/api/auth/signup", { name: "Plan Health", email: "plan-health@example.com", phone: "08012345678", password: "password123" });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const user = (await User.findOne({ email: "plan-health@example.com" }))._id;

  const bad = await Plan.create({ network: "Glo", name: "1.5GB - 14 days (Direct Data)", price: 491, validity: "14 days" });
  const good = await Plan.create({ network: "Glo", name: "1 GB - 30 days (SME)", price: 496, validity: "30 days" });
  const once = await Plan.create({ network: "MTN", name: "1GB Daily", price: 498, validity: "1 day" });

  await order(bad, user, 1, { providerStatusCode: "201" });
  await order(bad, user, 2, { status: "failed", providerStatus: "failed", failureReason: "delivery_failed" });
  await order(once, user, 3, { providerStatusCode: "201" });
  await order(good, user, 4, { status: "successful", providerStatus: "successful", providerStatusCode: "200" });
  // Never reached ClubKonnect: doesn't count against the plan.
  await order(good, user, 5, { status: "failed", providerStatus: "failed", providerReference: undefined });
  await order(good, user, 6, { status: "failed", providerStatus: "failed", providerReference: undefined });

  const emails = [];
  assert.equal(await pauseFailingPlans({ notify: async (subject, lines) => emails.push({ subject, lines }) }), 1);
  assert.equal(emails.length, 1);
  assert.match(emails[0].lines[0], /Direct Data/);

  const after = await Plan.findById(bad._id);
  assert.ok(after.pausedUntil > new Date());
  assert.equal((await Plan.findById(good._id)).pausedUntil, undefined);
  assert.equal((await Plan.findById(once._id)).pausedUntil, undefined);

  const list = await createClient(srv.baseUrl).get("/api/plans");
  const ids = list.body.plans.map((p) => p._id || p.id);
  assert.ok(!ids.includes(String(bad._id)), "paused plan is hidden");
  assert.ok(ids.includes(String(good._id)));

  const buy = await c.post("/api/transactions/data", { planId: String(bad._id), phone: "08074629560" });
  assert.equal(buy.status, 409);
  assert.equal(buy.body.code, "plan_paused");

  // Running again doesn't pause twice or send another email.
  assert.equal(await pauseFailingPlans({ notify: async (subject, lines) => emails.push({ subject, lines }) }), 0);
  assert.equal(emails.length, 1);

  // After the pause ends, the same old failures don't pause it again.
  await Plan.updateOne({ _id: bad._id }, { $set: { pausedUntil: new Date(Date.now() - 1000) } });
  assert.equal(await pauseFailingPlans({ notify: async () => {} }), 0);
  const back = await createClient(srv.baseUrl).get("/api/plans");
  assert.ok(back.body.plans.some((p) => String(p._id || p.id) === String(bad._id)));
});
