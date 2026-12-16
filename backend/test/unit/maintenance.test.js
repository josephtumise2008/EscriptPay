const test = require("node:test");
const assert = require("node:assert/strict");
const { maintenanceGuard, maintenanceOn } = require("../../src/middleware/maintenance");

const run = (method, url) => {
  let status = null;
  let nextCalled = false;
  const res = { status: (s) => ((status = s), { json: () => null }) };
  maintenanceGuard({ method, originalUrl: url }, res, () => (nextCalled = true));
  return { status, nextCalled };
};

test("maintenance blocks buying and top-ups but not sign-in, reading or settling", () => {
  const before = process.env.MAINTENANCE_MODE;
  process.env.MAINTENANCE_MODE = "true";
  try {
    assert.equal(maintenanceOn(), true);
    assert.equal(run("POST", "/api/transactions/data").status, 503);
    assert.equal(run("POST", "/api/transactions/airtime").status, 503);
    assert.equal(run("POST", "/api/transactions/bill").status, 503);
    assert.equal(run("POST", "/api/wallet/fund").status, 503);
    assert.equal(run("POST", "/api/gifts/open").status, 503);
    assert.equal(run("POST", "/api/bills/verify").status, 503);
    assert.equal(run("POST", "/api/transactions/verify").nextCalled, true);
    assert.equal(run("POST", "/api/wallet/verify").nextCalled, true);
    assert.equal(run("POST", "/api/auth/login").nextCalled, true);
    assert.equal(run("GET", "/api/wallet").nextCalled, true);
    assert.equal(run("GET", "/api/cron/sweep").nextCalled, true);
    assert.equal(run("POST", "/api/admin/transactions/x/resolve").nextCalled, true);
    process.env.MAINTENANCE_MODE = "false";
    assert.equal(run("POST", "/api/transactions/data").nextCalled, true);
  } finally {
    if (before === undefined) delete process.env.MAINTENANCE_MODE;
    else process.env.MAINTENANCE_MODE = before;
  }
});

test("maintenance is off in tests unless MAINTENANCE_MODE is set", () => {
  const before = process.env.MAINTENANCE_MODE;
  delete process.env.MAINTENANCE_MODE;
  assert.equal(maintenanceOn(), false);
  if (before !== undefined) process.env.MAINTENANCE_MODE = before;
});
