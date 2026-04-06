// adminAuthController.js
// handles admin panel authentication: login, profile, creating new admins
// admin tokens use the same JWT system as regular users but with isAdmin=true
// super admins can create other admins and assign granular permissions

const pool = require("../../config/database");
const bcrypt = require("bcrypt");
const {
  generateAccessToken,
  generateRefreshToken,
} = require("../../utils/jwt");
const { logAdminActivity } = require("../middleware/adminAuth");

class AdminAuthController {
  // authenticates admin by username or email, returns JWT tokens and permission info
  static async login(req, res) {
    try {
      const { username, password } = req.body;

      // Validation
      if (!username || !password) {
        return res.status(400).json({
          success: false,
          message: "Username and password are required",
        });
      }

      // Find admin by username or email
      const result = await pool.query(
        `SELECT * FROM admin_users 
                 WHERE (username = $1 OR email = $1) AND is_active = true`,
        [username],
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          success: false,
          message: "Invalid credentials",
        });
      }

      const admin = result.rows[0];

      // Verify password
      const validPassword = await bcrypt.compare(password, admin.password_hash);

      if (!validPassword) {
        return res.status(401).json({
          success: false,
          message: "Invalid credentials",
        });
      }

      // Update last login
      await pool.query(
        "UPDATE admin_users SET last_login = NOW() WHERE admin_id = $1",
        [admin.admin_id],
      );

      // Generate tokens
      const accessToken = generateAccessToken(
        admin.admin_id,
        admin.email,
        true,
      ); // true = isAdmin
      const refreshToken = generateRefreshToken(
        admin.admin_id,
        admin.email,
        true,
      );

      // Log activity
      await logAdminActivity(
        admin.admin_id,
        "login",
        null,
        null,
        "Admin logged in",
        req,
      );

      // Remove sensitive data
      delete admin.password_hash;

      res.json({
        success: true,
        message: "Admin login successful",
        data: {
          admin: {
            admin_id: admin.admin_id,
            username: admin.username,
            email: admin.email,
            role: admin.role,
            permissions: {
              manage_users: admin.can_manage_users,
              manage_challenges: admin.can_manage_challenges,
              review_fraud: admin.can_review_fraud,
              manage_partners: admin.can_manage_partners,
              view_analytics: admin.can_view_analytics,
            },
          },
          accessToken,
          refreshToken,
        },
      });
    } catch (error) {
      console.error("Admin login error:", error);
      res.status(500).json({
        success: false,
        message: "Server error during admin login",
        error: error.message,
      });
    }
  }

  /**
   * Create new admin (super admin only)
   */
  static async createAdmin(req, res) {
    try {
      const { username, email, password, role, permissions } = req.body;
      const creatorId = req.admin.admin_id;

      // Validation
      if (!username || !email || !password || !role) {
        return res.status(400).json({
          success: false,
          message: "Username, email, password, and role are required",
        });
      }

      // Check if username/email already exists
      const existing = await pool.query(
        "SELECT * FROM admin_users WHERE username = $1 OR email = $2",
        [username, email],
      );

      if (existing.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: "Username or email already exists",
        });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Insert new admin
      const result = await pool.query(
        `INSERT INTO admin_users (
                    username, email, password_hash, role,
                    can_manage_users, can_manage_challenges, can_review_fraud,
                    can_manage_partners, can_view_analytics, created_by
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                RETURNING admin_id, username, email, role, created_at`,
        [
          username,
          email,
          hashedPassword,
          role,
          permissions?.manage_users || false,
          permissions?.manage_challenges || false,
          permissions?.review_fraud || role === "moderator",
          permissions?.manage_partners || false,
          permissions?.view_analytics || true,
          creatorId,
        ],
      );

      const newAdmin = result.rows[0];

      // Log activity
      await logAdminActivity(
        creatorId,
        "admin_created",
        "admin",
        newAdmin.admin_id,
        `Created new admin: ${username} (${role})`,
        req,
      );

      res.status(201).json({
        success: true,
        message: "Admin created successfully",
        data: newAdmin,
      });
    } catch (error) {
      console.error("Create admin error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Get admin profile
   */
  static async getProfile(req, res) {
    try {
      const admin = req.admin;

      res.json({
        success: true,
        data: {
          admin_id: admin.admin_id,
          username: admin.username,
          email: admin.email,
          role: admin.role,
          permissions: {
            manage_users: admin.can_manage_users,
            manage_challenges: admin.can_manage_challenges,
            review_fraud: admin.can_review_fraud,
            manage_partners: admin.can_manage_partners,
            view_analytics: admin.can_view_analytics,
          },
          last_login: admin.last_login,
        },
      });
    } catch (error) {
      console.error("Get admin profile error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Get all admins (super admin only)
   */
  static async getAllAdmins(req, res) {
    try {
      const result = await pool.query(
        `SELECT admin_id, username, email, role, is_active, created_at, last_login,
                        can_manage_users, can_manage_challenges, can_review_fraud,
                        can_manage_partners, can_view_analytics
                 FROM admin_users
                 ORDER BY created_at DESC`,
      );

      res.json({
        success: true,
        data: {
          admins: result.rows,
          total: result.rows.length,
        },
      });
    } catch (error) {
      console.error("Get all admins error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Deactivate admin (super admin only)
   */
  static async deactivateAdmin(req, res) {
    try {
      const { adminId } = req.params;
      const actorId = req.admin.admin_id;

      // Can't deactivate yourself
      if (parseInt(adminId) === actorId) {
        return res.status(400).json({
          success: false,
          message: "Cannot deactivate your own account",
        });
      }

      const result = await pool.query(
        `UPDATE admin_users 
                 SET is_active = false 
                 WHERE admin_id = $1 
                 RETURNING username`,
        [adminId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Admin not found",
        });
      }

      // Log activity
      await logAdminActivity(
        actorId,
        "admin_deactivated",
        "admin",
        adminId,
        `Deactivated admin: ${result.rows[0].username}`,
        req,
      );

      res.json({
        success: true,
        message: "Admin deactivated successfully",
      });
    } catch (error) {
      console.error("Deactivate admin error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }
}

module.exports = AdminAuthController;
