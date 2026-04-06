// walletRoutes.js
// handles the token economy: checking balance, viewing transactions,
// browsing the marketplace, and redeeming tokens for partner vouchers
// redemption uses a database transaction to prevent race conditions on the balance

const express = require("express");
const router = express.Router();
const pool = require("../config/database");
const { verifyToken } = require("../middleware/auth");

// generates a unique coupon code like ECO-STAR-A3F2K9
function generateCoupon(partnerName) {
  const prefix = partnerName
    .replace(/[^A-Z]/gi, "")
    .toUpperCase()
    .slice(0, 4);
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `ECO-${prefix}-${rand}`;
}

//   GET /api/wallet/balance/:userId
// Returns current token balance + all-time earned/spent totals
router.get("/balance/:userId", verifyToken, async (req, res) => {
  const userId = parseInt(req.params.userId, 10);
  try {
    // Get balance from users table
    const userRes = await pool.query(
      `SELECT eco_tokens, eco_points FROM users WHERE user_id = $1`,
      [userId],
    );
    if (!userRes.rows.length)
      return res.status(404).json({ success: false, error: "User not found" });

    // Get lifetime stats from transaction ledger
    const statsRes = await pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN transaction_type='earned' THEN amount ELSE 0 END), 0) AS total_earned,
         COALESCE(SUM(CASE WHEN transaction_type='spent'  THEN amount ELSE 0 END), 0) AS total_spent
       FROM token_transactions WHERE user_id = $1`,
      [userId],
    );

    const { eco_tokens, eco_points } = userRes.rows[0];
    const { total_earned, total_spent } = statsRes.rows[0];

    res.json({
      success: true,
      balance: parseInt(eco_tokens || 0),
      eco_points: parseInt(eco_points || 0),
      total_earned: parseInt(total_earned),
      total_spent: parseInt(total_spent),
    });
  } catch (err) {
    console.error("Wallet balance error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

//   GET /api/wallet/transactions/:userId
// Returns last 30 transactions
router.get("/transactions/:userId", verifyToken, async (req, res) => {
  const userId = parseInt(req.params.userId, 10);
  const limit = parseInt(req.query.limit || 30, 10);
  try {
    const result = await pool.query(
      `SELECT transaction_id AS id, transaction_type AS type, amount, description, source, reference_id, created_at
       FROM token_transactions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [userId, limit],
    );
    res.json({ success: true, transactions: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

//   GET /api/wallet/marketplace
// Returns all active marketplace partners
router.get("/marketplace", verifyToken, async (req, res) => {
  const { category } = req.query;
  try {
    let query = `SELECT * FROM marketplace_partners WHERE is_active = true`;
    const params = [];
    if (category && category !== "all") {
      query += ` AND category = $1`;
      params.push(category);
    }
    query += ` ORDER BY token_cost ASC`;
    const result = await pool.query(query, params);
    res.json({ success: true, partners: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

//   GET /api/wallet/my-vouchers/:userId                    ─
// Returns user's active / past redemptions
router.get("/my-vouchers/:userId", verifyToken, async (req, res) => {
  const userId = parseInt(req.params.userId, 10);
  try {
    const result = await pool.query(
      `SELECT r.*, p.name AS partner_name, p.logo_emoji, p.category, p.discount_label
       FROM token_redemptions r
       JOIN marketplace_partners p ON p.id = r.partner_id
       WHERE r.user_id = $1
       ORDER BY r.redeemed_at DESC
       LIMIT 20`,
      [userId],
    );
    res.json({ success: true, vouchers: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

//   POST /api/wallet/redeem
// Spend tokens: create redemption record + coupon code
router.post("/redeem", verifyToken, async (req, res) => {
  const { userId, partnerId } = req.body;
  if (!userId || !partnerId) {
    return res
      .status(400)
      .json({ success: false, error: "userId and partnerId required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // lock the user row so two simultaneous redeems dont spend the same tokens
    const userRes = await client.query(
      `SELECT eco_tokens FROM users WHERE user_id = $1 FOR UPDATE`,
      [userId],
    );
    if (!userRes.rows.length) throw new Error("User not found");
    const balance = parseInt(userRes.rows[0].eco_tokens || 0);

    // 2. Get partner details
    const partnerRes = await client.query(
      `SELECT * FROM marketplace_partners WHERE id = $1 AND is_active = true`,
      [partnerId],
    );
    if (!partnerRes.rows.length)
      throw new Error("Partner not found or inactive");
    const partner = partnerRes.rows[0];

    // 3. Check balance
    if (balance < partner.token_cost) {
      throw new Error(
        `Not enough tokens. You have ${balance} but need ${partner.token_cost}.`,
      );
    }

    // 4. Deduct tokens
    await client.query(
      `UPDATE users SET eco_tokens = eco_tokens - $1 WHERE user_id = $2`,
      [partner.token_cost, userId],
    );

    // 5. Generate coupon
    const couponCode = generateCoupon(partner.name);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    // 6. Create redemption record
    const redemptionRes = await client.query(
      `INSERT INTO token_redemptions (user_id, partner_id, tokens_spent, coupon_code, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [userId, partnerId, partner.token_cost, couponCode, expiresAt],
    );

    // 7. Log transaction
    await client.query(
      `INSERT INTO token_transactions (user_id, transaction_type, amount, description, source, reference_id)
       VALUES ($1, 'spent', $2, $3, 'redemption', $4)`,
      [
        userId,
        partner.token_cost,
        `Redeemed: ${partner.discount_label} at ${partner.name}`,
        redemptionRes.rows[0].id,
      ],
    );

    // 8. Increment partner redemption count
    await client.query(
      `UPDATE marketplace_partners SET total_redeemed = total_redeemed + 1 WHERE id = $1`,
      [partnerId],
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      coupon_code: couponCode,
      partner: partner.name,
      discount: partner.discount_label,
      expires_at: expiresAt,
      new_balance: balance - partner.token_cost,
      redemption: redemptionRes.rows[0],
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Redeem error:", err);
    res.status(400).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
});

// add tokens, called after completing habits/challenges
router.post("/add-tokens", verifyToken, async (req, res) => {
  const { userId, amount, description, source, referenceId } = req.body;
  if (!userId || !amount || amount <= 0) {
    return res
      .status(400)
      .json({ success: false, error: "userId and positive amount required" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE users SET eco_tokens = eco_tokens + $1 WHERE user_id = $2`,
      [amount, userId],
    );
    await client.query(
      `INSERT INTO token_transactions (user_id, transaction_type, amount, description, source, reference_id)
       VALUES ($1, 'earned', $2, $3, $4, $5)`,
      [
        userId,
        amount,
        description || `Earned ${amount} tokens`,
        source || "habit",
        referenceId || null,
      ],
    );
    await client.query("COMMIT");
    const balRes = await pool.query(
      `SELECT eco_tokens FROM users WHERE user_id = $1`,
      [userId],
    );
    res.json({
      success: true,
      new_balance: parseInt(balRes.rows[0].eco_tokens || 0),
    });
  } catch (err) {
    await client.query("ROLLBACK");
    res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;
