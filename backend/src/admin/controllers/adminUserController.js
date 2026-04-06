// adminUserController.js
// user management from the admin panel
// admins can list users with pagination, search, view details, ban/suspend/unban
// all moderation actions are logged via logAdminActivity for accountability

const pool = require("../../config/database");
const { logAdminActivity } = require("../middleware/adminAuth");

class AdminUserController {
  // paginated user list, ordered by newest first
  static async getAllUsers(req, res) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 20;
      const offset = (page - 1) * limit;

      const result = await pool.query(
        `SELECT user_id, name, email, city, age, eco_tokens, total_points,
                carbon_saved_total, account_status, is_active,
                created_at, last_login, current_streak
         FROM users
         ORDER BY created_at DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset],
      );

      const totalResult = await pool.query("SELECT COUNT(*) FROM users");
      const total = parseInt(totalResult.rows[0].count);

      res.json({
        success: true,
        data: {
          users: result.rows,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
          },
        },
      });
    } catch (error) {
      console.error("Get all users error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Search users
   */
  static async searchUsers(req, res) {
    try {
      const { q } = req.query;

      if (!q) {
        return res.status(400).json({
          success: false,
          message: "Search query is required",
        });
      }

      const result = await pool.query(
        `SELECT user_id, name, email, city, age, eco_tokens, total_points,
                carbon_saved_total, account_status, is_active,
                created_at, last_login, current_streak
         FROM users
         WHERE name ILIKE $1 OR email ILIKE $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [`%${q}%`],
      );

      res.json({
        success: true,
        data: {
          users: result.rows,
          total: result.rows.length,
        },
      });
    } catch (error) {
      console.error("Search users error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Get user details
   */
  static async getUserDetails(req, res) {
    try {
      const { userId } = req.params;

      const result = await pool.query(
        `SELECT user_id, name, email, city, age, dietary_preference,
                eco_tokens, total_points, eco_points, carbon_saved_total,
                account_status, is_active, created_at, last_login,
                current_streak, longest_streak, last_logged_date
         FROM users
         WHERE user_id = $1`,
        [userId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      res.json({
        success: true,
        data: result.rows[0],
      });
    } catch (error) {
      console.error("Get user details error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  // permanently ban a user, they wont be able to log in anymore
  // requires a reason so there's a record of why the ban happened
  static async banUser(req, res) {
    try {
      const { userId } = req.params;
      const { reason } = req.body;
      const adminId = req.admin.admin_id;

      if (!reason) {
        return res.status(400).json({
          success: false,
          message: "Ban reason is required",
        });
      }

      const result = await pool.query(
        `UPDATE users
         SET account_status = 'banned',
             suspended_until = NULL,
             suspension_reason = $1
         WHERE user_id = $2
         RETURNING name`,
        [reason, userId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      await logAdminActivity(
        adminId,
        "user_banned",
        "user",
        userId,
        `Banned user: ${result.rows[0].name} - Reason: ${reason}`,
        req,
      );

      res.json({
        success: true,
        message: "User banned successfully",
      });
    } catch (error) {
      console.error("Ban user error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  // temporary suspension with a set duration (defaults to 7 days)
  // the auth middleware auto lifts the suspension when the date passes
  static async suspendUser(req, res) {
    try {
      const { userId } = req.params;
      const { reason, duration_days } = req.body;
      const adminId = req.admin.admin_id;

      if (!reason) {
        return res.status(400).json({
          success: false,
          message: "Suspension reason is required",
        });
      }

      const days = parseInt(duration_days) || 7;
      const suspendedUntil = new Date();
      suspendedUntil.setDate(suspendedUntil.getDate() + days);

      const result = await pool.query(
        `UPDATE users
         SET account_status = 'suspended',
             suspended_until = $1,
             suspension_reason = $2
         WHERE user_id = $3
         RETURNING name`,
        [suspendedUntil.toISOString(), reason, userId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      await logAdminActivity(
        adminId,
        "user_suspended",
        "user",
        userId,
        `Suspended user: ${result.rows[0].name} for ${days} days - Reason: ${reason}`,
        req,
      );

      res.json({
        success: true,
        message: `User suspended for ${days} days`,
      });
    } catch (error) {
      console.error("Suspend user error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Unban/unsuspend user
   */
  static async unbanUser(req, res) {
    try {
      const { userId } = req.params;
      const adminId = req.admin.admin_id;

      const result = await pool.query(
        `UPDATE users
         SET account_status = 'active',
             suspended_until = NULL,
             suspension_reason = NULL
         WHERE user_id = $1
         RETURNING name`,
        [userId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      await logAdminActivity(
        adminId,
        "user_unbanned",
        "user",
        userId,
        `Unbanned/unsuspended user: ${result.rows[0].name}`,
        req,
      );

      res.json({
        success: true,
        message: "User restored successfully",
      });
    } catch (error) {
      console.error("Unban user error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }
}

module.exports = AdminUserController;
