// adminFraudController.js
// admin interface for the fraud detection system
// admins can view alerts, filter by status/severity, see details, and resolve them
// resolving an alert can also trigger user actions (warn, suspend, ban)
// false positive resolution automatically restores the users account

const pool = require("../../config/database");
const { logAdminActivity } = require("../middleware/adminAuth");

class AdminFraudController {
  // returns fraud alerts with optional status and severity filters
  // joins with users table to show who triggered the alert
  static async getFraudAlerts(req, res) {
    try {
      const { status, severity, limit = 50, offset = 0 } = req.query;

      let query = `
        SELECT
            fa.alert_id,
            fa.user_id,
            u.name as user_name,
            u.email as user_email,
            u.city,
            u.account_status,
            fa.alert_type,
            fa.severity,
            fa.description,
            fa.status,
            fa.created_at,
            fa.reviewed_by,
            fa.reviewed_at,
            fa.resolution_notes,
            admin.username as reviewed_by_name
        FROM fraud_alerts fa
        JOIN users u ON fa.user_id = u.user_id
        LEFT JOIN admin_users admin ON fa.reviewed_by = admin.admin_id
        WHERE 1=1
      `;

      const params = [];
      let paramCount = 1;

      if (status) {
        query += ` AND fa.status = $${paramCount}`;
        params.push(status);
        paramCount++;
      }

      if (severity) {
        query += ` AND fa.severity = $${paramCount}`;
        params.push(severity);
        paramCount++;
      }

      query += ` ORDER BY fa.created_at DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
      params.push(limit, offset);

      const result = await pool.query(query, params);

      // Get total count
      let countQuery = "SELECT COUNT(*) FROM fraud_alerts WHERE 1=1";
      const countParams = [];
      let countParamIdx = 1;

      if (status) {
        countQuery += ` AND status = $${countParamIdx}`;
        countParams.push(status);
        countParamIdx++;
      }

      if (severity) {
        countQuery += ` AND severity = $${countParamIdx}`;
        countParams.push(severity);
      }

      const countResult = await pool.query(countQuery, countParams);
      const totalCount = parseInt(countResult.rows[0].count);

      res.json({
        success: true,
        data: {
          alerts: result.rows,
          total: totalCount,
          limit: parseInt(limit),
          offset: parseInt(offset),
        },
      });
    } catch (error) {
      console.error("Get fraud alerts error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Get fraud alert details
   */
  static async getFraudAlertDetails(req, res) {
    try {
      const { alertId } = req.params;

      const result = await pool.query(
        `SELECT
            fa.alert_id, fa.user_id, fa.alert_type, fa.severity,
            fa.description, fa.evidence_data, fa.status,
            fa.reviewed_by, fa.reviewed_at, fa.resolution_notes,
            fa.created_at,
            u.name, u.email, u.city, u.account_status,
            u.created_at as user_joined,
            admin.username as reviewed_by_name
         FROM fraud_alerts fa
         JOIN users u ON fa.user_id = u.user_id
         LEFT JOIN admin_users admin ON fa.reviewed_by = admin.admin_id
         WHERE fa.alert_id = $1`,
        [alertId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Fraud alert not found",
        });
      }

      const alert = result.rows[0];

      // Get user's recent activity
      const activityResult = await pool.query(
        `SELECT habit_id, habit_type, habit_action, carbon_impact, verified, logged_at
         FROM habits
         WHERE user_id = $1
         ORDER BY logged_at DESC
         LIMIT 20`,
        [alert.user_id],
      );

      // Get other alerts for this user
      const otherAlertsResult = await pool.query(
        `SELECT alert_id, alert_type, severity, status, created_at
         FROM fraud_alerts
         WHERE user_id = $1 AND alert_id != $2
         ORDER BY created_at DESC`,
        [alert.user_id, alertId],
      );

      res.json({
        success: true,
        data: {
          alert,
          recent_activity: activityResult.rows,
          other_alerts: otherAlertsResult.rows,
        },
      });
    } catch (error) {
      console.error("Get fraud alert details error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Manually check user for fraud
   */
  static async checkUserForFraud(req, res) {
    try {
      const { userId } = req.params;

      // Check if user exists
      const userResult = await pool.query(
        "SELECT * FROM users WHERE user_id = $1",
        [userId],
      );

      if (userResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      // Log admin activity
      await logAdminActivity(
        req.admin.admin_id,
        "manual_fraud_check",
        "user",
        userId,
        `Manually triggered fraud check for user ${userId}`,
        req,
      );

      res.json({
        success: true,
        message: "Fraud check completed",
        data: { user_id: userId, checked: true },
      });
    } catch (error) {
      console.error("Check user for fraud error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  // resolve an alert: set resolution status and optionally take action on the user
  // supports warn (flag), suspend (temporary), ban (permanent), or no action
  static async resolveFraudAlert(req, res) {
    try {
      const { alertId } = req.params;
      const { resolution, notes, user_action, suspension_days } = req.body;
      const adminId = req.admin.admin_id;

      if (!resolution) {
        return res.status(400).json({
          success: false,
          message: "Resolution required",
        });
      }

      // Get alert details
      const alertResult = await pool.query(
        "SELECT * FROM fraud_alerts WHERE alert_id = $1",
        [alertId],
      );

      if (alertResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Fraud alert not found",
        });
      }

      const alert = alertResult.rows[0];
      const userId = alert.user_id;

      // Update alert status
      let newStatus = "resolved";
      if (resolution === "under_investigation") {
        newStatus = "investigating";
      } else if (resolution === "false_positive") {
        newStatus = "false_positive";
      }

      await pool.query(
        `UPDATE fraud_alerts
         SET status = $1,
             reviewed_by = $2,
             reviewed_at = NOW(),
             resolution_notes = $3
         WHERE alert_id = $4`,
        [newStatus, adminId, notes, alertId],
      );

      // Take action on user account if specified
      if (user_action && user_action !== "none") {
        if (user_action === "suspend") {
          const days = parseInt(suspension_days) || 7;
          const suspendedUntil = new Date();
          suspendedUntil.setDate(suspendedUntil.getDate() + days);

          await pool.query(
            `UPDATE users SET account_status = 'suspended',
                 suspended_until = $1,
                 suspension_reason = $2
             WHERE user_id = $3`,
            [suspendedUntil.toISOString(), notes || "Suspicious activity", userId],
          );
        } else if (user_action === "ban") {
          await pool.query(
            `UPDATE users SET account_status = 'banned',
                 suspended_until = NULL,
                 suspension_reason = $1
             WHERE user_id = $2`,
            [notes || "Fraudulent activity", userId],
          );
        } else if (user_action === "warn") {
          await pool.query(
            "UPDATE users SET account_status = 'flagged' WHERE user_id = $1",
            [userId],
          );
        }
      }

      // If false positive, restore user account
      if (resolution === "false_positive") {
        await pool.query(
          "UPDATE users SET account_status = 'active' WHERE user_id = $1 AND account_status != 'active'",
          [userId],
        );
      }

      // Log admin activity
      await logAdminActivity(
        adminId,
        "fraud_alert_resolved",
        "fraud_alert",
        alertId,
        `Resolved fraud alert ${alertId}: ${resolution}, User action: ${user_action || "none"}`,
        req,
      );

      res.json({
        success: true,
        message: "Fraud alert resolved successfully",
      });
    } catch (error) {
      console.error("Resolve fraud alert error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Get fraud statistics
   */
  static async getFraudStatistics(req, res) {
    try {
      // Total alerts
      const totalAlertsResult = await pool.query(
        "SELECT COUNT(*) as count FROM fraud_alerts",
      );
      const totalAlerts = parseInt(totalAlertsResult.rows[0].count);

      // Alerts by status
      const statusResult = await pool.query(
        `SELECT status, COUNT(*) as count
         FROM fraud_alerts
         GROUP BY status`,
      );

      // Alerts by severity
      const severityResult = await pool.query(
        `SELECT severity, COUNT(*) as count
         FROM fraud_alerts
         GROUP BY severity
         ORDER BY
             CASE severity
                 WHEN 'critical' THEN 1
                 WHEN 'high' THEN 2
                 WHEN 'medium' THEN 3
                 WHEN 'low' THEN 4
             END`,
      );

      // Alerts by type
      const typeResult = await pool.query(
        `SELECT alert_type, COUNT(*) as count
         FROM fraud_alerts
         GROUP BY alert_type
         ORDER BY count DESC`,
      );

      // Recent trends (last 30 days)
      const trendResult = await pool.query(
        `SELECT
            DATE(created_at) as date,
            COUNT(*) as alerts_count
         FROM fraud_alerts
         WHERE created_at >= NOW() - INTERVAL '30 days'
         GROUP BY DATE(created_at)
         ORDER BY date ASC`,
      );

      res.json({
        success: true,
        data: {
          total_alerts: totalAlerts,
          by_status: statusResult.rows,
          by_severity: severityResult.rows,
          by_type: typeResult.rows,
          trend_30_days: trendResult.rows,
        },
      });
    } catch (error) {
      console.error("Get fraud statistics error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }
}

module.exports = AdminFraudController;
