// Maintenance mode: customers can sign in and see their wallet, but can't
// buy, top up, pay bills or open gifts. Orders already sent keep settling
// (cron, supplier callbacks, payment verification) and failed wallet orders
// are still refunded automatically. Admin routes stay open.
//
// On by default while MAINTENANCE_DEFAULT_ON is true below. Override in
// Vercel with MAINTENANCE_MODE=false (or =true). Never on in tests unless set.
const MAINTENANCE_DEFAULT_ON = true;
const MESSAGE = "EscriptPay is down for maintenance and will be back within 48 hours. Your wallet balance is safe. Sorry for the inconvenience.";

const maintenanceOn = () => {
  const v = String(process.env.MAINTENANCE_MODE || "").trim().toLowerCase();
  if (v === "true") return true;
  if (v === "false") return false;
  return process.env.NODE_ENV !== "test" && MAINTENANCE_DEFAULT_ON;
};

// Writes that are always allowed (settling things already paid for).
const ALLOWED = [/^\/api\/transactions\/verify\/?$/, /^\/api\/wallet\/verify\/?$/];
const BLOCKED_PREFIXES = ["/api/transactions", "/api/wallet", "/api/bills", "/api/gifts"];

const maintenanceGuard = (req, res, next) => {
  if (!maintenanceOn() || ["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const path = (req.originalUrl || req.url || "").split("?")[0];
  if (ALLOWED.some((re) => re.test(path))) return next();
  if (!BLOCKED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) return next();
  return res.status(503).json({ success: false, code: "maintenance", message: MESSAGE });
};

module.exports = { maintenanceGuard, maintenanceOn, MAINTENANCE_MESSAGE: MESSAGE };
