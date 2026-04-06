// adminRoutes.js
// legacy admin routes with simpler endpoints (no role based permissions)
// the newer admin system under /admin/ folders has proper auth and permissions
// this file is kept for backward compatibility

const express = require("express");
const router = express.Router();
const pool = require("../config/database");
const bcrypt = require("bcrypt");
const { generateAccessToken } = require("../utils/jwt");

router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    // For now, hardcoded admin credentials
    // In production, store in admin_users table
    if (username === "admin" && password === "admin123") {
      const token = generateAccessToken(1, "admin@ecofy.com");
      return res.json({
        success: true,
        message: "Login successful",
        token,
        user: { username: "admin", role: "super_admin" },
      });
    }

    res.status(401).json({
      success: false,
      message: "Invalid credentials",
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Global Analytics
router.get("/analytics/global", async (req, res) => {
  try {
    // Total users
    const usersResult = await pool.query("SELECT COUNT(*) as count FROM users");
    const total_users = parseInt(usersResult.rows[0].count);

    // Carbon saved
    const carbonResult = await pool.query(
      "SELECT COALESCE(SUM(ABS(carbon_impact)), 0) as total FROM habits WHERE carbon_impact < 0",
    );
    const carbon_saved_kg = parseFloat(carbonResult.rows[0].total);

    // Active today
    const activeResult = await pool.query(
      `SELECT COUNT(DISTINCT user_id) as count FROM habits 
       WHERE DATE(logged_at) = CURRENT_DATE`,
    );
    const active_today = parseInt(activeResult.rows[0].count);

    // Challenges completed
    const challengesResult = await pool.query(
      `SELECT COUNT(*) as count FROM user_challenges 
       WHERE status = 'completed'`,
    );
    const challenges_completed = parseInt(challengesResult.rows[0].count);

    // Daily users (last 7 days)
    const dailyResult = await pool.query(`
      SELECT 
        DATE(logged_at) as date,
        COUNT(DISTINCT user_id) as users
      FROM habits
      WHERE logged_at >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY DATE(logged_at)
      ORDER BY date
    `);
    const daily_users = dailyResult.rows;

    res.json({
      success: true,
      data: {
        total_users,
        carbon_saved_kg,
        active_today,
        challenges_completed,
        daily_users,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// City Analytics
router.get("/analytics/cities", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        u.city,
        COUNT(DISTINCT u.user_id) as user_count,
        COALESCE(SUM(ABS(h.carbon_impact)), 0) as carbon_saved
      FROM users u
      LEFT JOIN habits h ON u.user_id = h.user_id AND h.carbon_impact < 0
      GROUP BY u.city
      ORDER BY user_count DESC
    `);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get All Users
router.get("/users", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        user_id, name, email, city, eco_tokens, 
        carbon_saved_total, account_status, created_at
      FROM users
      ORDER BY created_at DESC
      LIMIT 100
    `);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Search Users
router.get("/users/search", async (req, res) => {
  try {
    const { q } = req.query;
    const result = await pool.query(
      `
      SELECT user_id, name, email, city, eco_tokens, carbon_saved_total, account_status
      FROM users
      WHERE name ILIKE $1 OR email ILIKE $1
      LIMIT 20
    `,
      [`%${q}%`],
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get User Details
router.get("/users/:userId", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM users WHERE user_id = $1", [
      req.params.userId,
    ]);

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Ban User
router.post("/users/:userId/ban", async (req, res) => {
  try {
    await pool.query(
      "UPDATE users SET account_status = $1 WHERE user_id = $2",
      ["banned", req.params.userId],
    );

    res.json({
      success: true,
      message: "User banned successfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Unban User
router.post("/users/:userId/unban", async (req, res) => {
  try {
    await pool.query(
      "UPDATE users SET account_status = $1 WHERE user_id = $2",
      ["active", req.params.userId],
    );

    res.json({
      success: true,
      message: "User unbanned successfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Fraud Alerts
router.get("/fraud/alerts", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT * FROM fraud_alerts
      ORDER BY created_at DESC
      LIMIT 100
    `);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Fraud Statistics
router.get("/fraud/statistics", async (req, res) => {
  try {
    const totalResult = await pool.query(
      "SELECT COUNT(*) as count FROM fraud_alerts",
    );
    const pendingResult = await pool.query(
      `SELECT COUNT(*) as count FROM fraud_alerts WHERE status = 'pending'`,
    );
    const resolvedResult = await pool.query(
      `SELECT COUNT(*) as count FROM fraud_alerts WHERE status = 'resolved'`,
    );
    const falsePositiveResult = await pool.query(
      `SELECT COUNT(*) as count FROM fraud_alerts WHERE status = 'false_positive'`,
    );

    res.json({
      success: true,
      data: {
        total_alerts: parseInt(totalResult.rows[0].count),
        pending_alerts: parseInt(pendingResult.rows[0].count),
        resolved_alerts: parseInt(resolvedResult.rows[0].count),
        false_positives: parseInt(falsePositiveResult.rows[0].count),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Resolve Fraud Alert
router.post("/fraud/resolve/:id", async (req, res) => {
  try {
    const { resolution, notes } = req.body;
    const alertId = req.params.id;

    let newStatus = "resolved";
    if (resolution === "false_positive") newStatus = "false_positive";

    await pool.query(
      `UPDATE fraud_alerts 
       SET status = $1, resolution_notes = $2, reviewed_at = NOW()
       WHERE alert_id = $3`,
      [newStatus, notes, alertId],
    );

    // If confirmed fraud and resolution is ban
    if (resolution === "confirmed_fraud") {
      const alert = await pool.query(
        "SELECT user_id FROM fraud_alerts WHERE alert_id = $1",
        [alertId],
      );
      if (alert.rows.length > 0) {
        await pool.query(
          "UPDATE users SET account_status = $1 WHERE user_id = $2",
          ["banned", alert.rows[0].user_id],
        );
      }
    }

    res.json({
      success: true,
      message: "Alert resolved successfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get All Challenges
router.get("/challenges", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT * FROM challenges
      ORDER BY created_at DESC
    `);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create Challenge
router.post("/challenges", async (req, res) => {
  try {
    const {
      title,
      description,
      challenge_type,
      difficulty,
      tokens_reward,
      points_reward,
      location_name,
      latitude,
      longitude,
      city,
    } = req.body;

    const result = await pool.query(
      `
      INSERT INTO challenges (
        title, description, challenge_type, difficulty,
        tokens_reward, points_reward, location_name,
        latitude, longitude, city
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `,
      [
        title,
        description,
        challenge_type,
        difficulty,
        tokens_reward,
        points_reward,
        location_name,
        latitude,
        longitude,
        city,
      ],
    );

    res.status(201).json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update Challenge
router.put("/challenges/:id", async (req, res) => {
  try {
    const updates = req.body;
    const challengeId = req.params.id;

    const result = await pool.query(
      `
      UPDATE challenges
      SET title = $1, description = $2, challenge_type = $3,
          difficulty = $4, tokens_reward = $5, points_reward = $6,
          location_name = $7, latitude = $8, longitude = $9, city = $10
      WHERE challenge_id = $11
      RETURNING *
    `,
      [
        updates.title,
        updates.description,
        updates.challenge_type,
        updates.difficulty,
        updates.tokens_reward,
        updates.points_reward,
        updates.location_name,
        updates.latitude,
        updates.longitude,
        updates.city,
        challengeId,
      ],
    );

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete Challenge
router.delete("/challenges/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM challenges WHERE challenge_id = $1", [
      req.params.id,
    ]);

    res.json({
      success: true,
      message: "Challenge deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
