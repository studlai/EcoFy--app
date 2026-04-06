// adminAuth.js
// middleware for the admin panel authentication system
// verifyAdmin checks the JWT and confirms the user is in the admin_users table
// requirePermission checks granular permissions (manage_users, review_fraud, etc.)
// every admin action gets logged to admin_activity_logs for audit trail

const { verifyAccessToken } = require("../../utils/jwt");
const pool = require("../../config/database");

// verify the request comes from an active admin account
const verifyAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "No admin token provided",
      });
    }

    const token = authHeader.split(" ")[1];

    // Verify token
    const decoded = verifyAccessToken(token);

    // Check if user is admin
    const result = await pool.query(
      `SELECT admin_id, username, email, role, 
                    can_manage_users, can_manage_challenges, 
                    can_review_fraud, can_manage_partners, can_view_analytics,
                    is_active
             FROM admin_users 
             WHERE admin_id = $1`,
      [decoded.adminId],
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "Not an admin user",
      });
    }

    const admin = result.rows[0];

    // Check if admin is active
    if (!admin.is_active) {
      return res.status(403).json({
        success: false,
        message: "Admin account is deactivated",
      });
    }

    // Attach admin to request
    req.admin = admin;
    next();
  } catch (error) {
    console.error("Admin auth error:", error);
    return res.status(401).json({
      success: false,
      message: "Invalid admin token",
      error: error.message,
    });
  }
};

// check if the admin has a specific permission before allowing access
// permissions are stored as boolean columns in admin_users (can_manage_users, etc.)
const requirePermission = (permission) => {
  return (req, res, next) => {
    if (!req.admin) {
      return res.status(401).json({
        success: false,
        message: "Admin authentication required",
      });
    }

    if (!req.admin[permission]) {
      return res.status(403).json({
        success: false,
        message: `Permission denied: ${permission} required`,
      });
    }

    next();
  };
};

// only super admins can create/deactivate other admins
const requireSuperAdmin = (req, res, next) => {
  if (!req.admin || req.admin.role !== "super_admin") {
    return res.status(403).json({
      success: false,
      message: "Super admin access required",
    });
  }
  next();
};

// logs every admin action (login, ban, resolve fraud, etc.) with IP and user agent
const logAdminActivity = async (
  adminId,
  actionType,
  targetType,
  targetId,
  description,
  req,
) => {
  try {
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers["user-agent"];

    await pool.query(
      `INSERT INTO admin_activity_logs 
             (admin_id, action_type, target_type, target_id, description, ip_address, user_agent)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        adminId,
        actionType,
        targetType,
        targetId,
        description,
        ipAddress,
        userAgent,
      ],
    );
  } catch (error) {
    console.error("Failed to log admin activity:", error);
  }
};

module.exports = {
  verifyAdmin,
  requirePermission,
  requireSuperAdmin,
  logAdminActivity,
};
