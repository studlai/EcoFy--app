const { verifyAccessToken } = require("../utils/jwt");
const pool = require("../config/database");

const authMiddleware = async (req, res, next) => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access token required",
      });
    }

    // Extract token
    const token = authHeader.split(" ")[1];

    // Verify token
    const decoded = verifyAccessToken(token);

    // Check account status in database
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

    // Add user info to request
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
