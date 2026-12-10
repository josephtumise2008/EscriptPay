const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { getWallet, getRewards, getBalance, fundWallet, verifyFunding, quoteFunding, removeCard, getAccount, createAccount } = require("../controllers/walletController");

const { requireVerifiedEmail } = require("../services/email/verification");

const router = express.Router();

router.use(requireAuth);

router.get("/", getWallet);
router.get("/rewards", getRewards);
router.get("/balance", getBalance);
router.get("/quote", quoteFunding);
router.post("/fund", requireVerifiedEmail, fundWallet);
router.post("/verify", verifyFunding);
router.delete("/card", removeCard);
router.get("/account", getAccount);
router.post("/account", requireVerifiedEmail, createAccount);

module.exports = router;
