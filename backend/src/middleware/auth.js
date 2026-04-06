// auth.js
// JWT authentication middleware for regular (non-admin) users
// verifies the token, checks if the user is banned or suspended,
// and auto lifts expired suspensions before letting the request through

const { verifyAccessToken } = require("../utils/jwt");
const pool = require("../config/database");

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access token required",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = verifyAccessToken(token);

    // check if the user has been banned or suspended since they last logged in
    const userResult = await pool.query(
      "SELECT account_status, suspended_until, suspension_reason FROM users WHERE user_id = $1",
      [decoded.userId],
    );

    if (userResult.rows.length > 0) {
      const { account_status, suspended_until, suspension_reason } = userResult.rows[0];

      if (account_status === "banned") {
        return res.status(403).json({
          success: false,
          message: suspension_reason || "Your account has been permanently banned.",
          account_status: "banned",
        });
      }

      if (account_status === "suspended") {
        // Check if suspension has expired
        if (suspended_until && new Date(suspended_until) <= new Date()) {
          // Auto-lift expired suspension
          await pool.query(
            "UPDATE users SET account_status = 'active', suspended_until = NULL, suspension_reason = NULL WHERE user_id = $1",
            [decoded.userId],
          );
        } else {
          return res.status(403).json({
            success: false,
            message: suspension_reason || "Your account has been suspended.",
            account_status: "suspended",
            suspended_until: suspended_until,
          });
        }
      }
    }

    // attach decoded token payload so controllers can access req.user.userId
    req.user = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
      error: error.message,
    });
  }
};

module.exports = { protect: authMiddleware, verifyToken: authMiddleware };
