// One word for where an order stands, shared by History and the Receipt.
//   delivered | refunded | failed | payment | slow | sending
const SLOW_AFTER_MS = 3 * 60 * 1000;

export const orderState = (tx = {}, now = Date.now()) => {
  if (tx.status === "successful") return "delivered";
  if (tx.status === "failed") {
    return tx.paymentProvider === "wallet" || /refund/.test(tx.failureReason || "") ? "refunded" : "failed";
  }
  if (tx.paymentStatus === "pending") return "payment";
  const started = new Date(tx.createdAt || now).getTime();
  return now - started >= SLOW_AFTER_MS ? "slow" : "sending";
};

// Label + Tailwind classes (pill background and text, light and dark).
export const ORDER_PILL = {
  delivered: { label: "Delivered", cls: "bg-[#dcfce7] text-[#15803d] dark:bg-[#0f2e1c] dark:text-[#4ade80]" },
  refunded: { label: "Refunded", cls: "bg-[#ede9fe] text-[#4f46e5] dark:bg-[#1e1b3a] dark:text-[#a5b4fc]" },
  failed: { label: "Failed", cls: "bg-[#fee2e2] text-[#dc2626] dark:bg-[#3a1212] dark:text-[#f87171]" },
  payment: { label: "Awaiting payment", cls: "bg-[#fef3c7] text-[#b45309] dark:bg-[#3a2a08] dark:text-[#fcd34d]" },
  slow: { label: "Taking longer", cls: "bg-[#fef3c7] text-[#b45309] dark:bg-[#3a2a08] dark:text-[#fcd34d]" },
  sending: { label: "Sending", cls: "bg-[#ede9fe] text-[#4f46e5] dark:bg-[#1e1b3a] dark:text-[#a5b4fc]" },
};

// Colour circle for cable and electricity providers (networks use NetworkBadge).
export const BILL_BADGES = {
  dstv: { tag: "DStv", bg: "#0a6ed1", ink: "#ffffff" },
  gotv: { tag: "GOtv", bg: "#16a34a", ink: "#ffffff" },
  startimes: { tag: "Star", bg: "#f97316", ink: "#ffffff" },
};
