// authController.js
// handles user registration, login, profile viewing and updating
// registration checks for duplicate devices as a fraud prevention measure
// login also checks account status (banned/suspended) before allowing access

const pool = require("../config/database");
const bcrypt = require("bcrypt");
const { generateAccessToken, generateRefreshToken } = require("../utils/jwt");
const FraudDetector = require("../utils/fraudDetection");

class AuthController {
  static async register(req, res) {
    try {
      const {
        name,
        email,
        password,
        age,
        city,
        dietary_preference,
        device_id,
      } = req.body;

      if (!name || !email || !password || !city) {
        return res.status(400).json({
          success: false,
          message: "Name, email, password, and city are required",
        });
      }

      const existingUser = await pool.query(
        "SELECT * FROM users WHERE email = $1",
        [email],
      );

      if (existingUser.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: "Email already registered",
        });
      }

      // check if another account already exists on this device
      // still allows registration but creates a fraud alert for admins to review
      if (device_id) {
        const isDuplicate = await FraudDetector.checkDuplicateDevice(device_id);

        if (isDuplicate) {
          await FraudDetector.createAlert(
            null,
            "multiple_accounts",
            "high",
            `Multiple accounts detected from device: ${device_id}`,
            { device_id, email },
          );

          // still allow registration but flag it
          console.warn(
            ` Potential fraud: Multiple accounts from device ${device_id}`,
          );
        }
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const result = await pool.query(
        `INSERT INTO users (name, email, password_hash, age, city, dietary_preference, device_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING user_id, name, email, city, eco_tokens, created_at`,
        [name, email, hashedPassword, age, city, dietary_preference, device_id],
      );

      const user = result.rows[0];

      const accessToken = generateAccessToken(user.user_id, user.email);
      const refreshToken = generateRefreshToken(user.user_id, user.email);

      res.status(201).json({
        success: true,
        message: "User registered successfully",
        data: {
          user,
          accessToken,
          refreshToken,
        },
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({
        success: false,
        message: "Server error during registration",
        error: error.message,
      });
    }
  }

  // login flow: validate credentials, check account status, update last login, return tokens
  static async login(req, res) {
    try {
      const { email, password, device_id } = req.body;

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: "Email and password are required",
        });
      }

      const result = await pool.query("SELECT * FROM users WHERE email = $1", [
        email,
      ]);

      if (result.rows.length === 0) {
        return res.status(401).json({
          success: false,
          message: "Invalid credentials",
        });
      }

      const user = result.rows[0];

      const validPassword = await bcrypt.compare(password, user.password_hash);

      if (!validPassword) {
        return res.status(401).json({
          success: false,
          message: "Invalid credentials",
        });
      }

      if (user.account_status === "banned") {
        return res.status(403).json({
          success: false,
          message: user.suspension_reason || "Your account has been permanently banned.",
          account_status: "banned",
        });
      }

      if (user.account_status === "suspended") {
        if (user.suspended_until && new Date(user.suspended_until) <= new Date()) {
          // auto-lift expired suspension
          await pool.query(
            "UPDATE users SET account_status = 'active', suspended_until = NULL, suspension_reason = NULL WHERE user_id = $1",
            [user.user_id],
          );
        } else {
          return res.status(403).json({
            success: false,
            message: user.suspension_reason || "Your account has been suspended.",
            account_status: "suspended",
            suspended_until: user.suspended_until,
          });
        }
      }

      await pool.query(
        "UPDATE users SET last_login = NOW(), device_id = $1 WHERE user_id = $2",
        [device_id, user.user_id],
      );

      const accessToken = generateAccessToken(user.user_id, user.email);
      const refreshToken = generateRefreshToken(user.user_id, user.email);

      delete user.password_hash;

      res.json({
        success: true,
        message: "Login successful",
        data: {
          user,
          accessToken,
          refreshToken,
        },
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({
        success: false,
        message: "Server error during login",
        error: error.message,
      });
    }
  }

  static async getProfile(req, res) {
    try {
      const userId = req.user.userId;

      const result = await pool.query(
        `SELECT u.user_id, u.name, u.email, u.age, u.city, u.dietary_preference,
                u.eco_tokens, COALESCE(u.eco_points, 0) AS eco_points, u.total_points, u.carbon_saved_total, u.created_at,
                (SELECT COUNT(*) FROM user_challenges uc WHERE uc.user_id = u.user_id AND uc.status = 'completed')::int AS challenges_completed
         FROM users u
         WHERE u.user_id = $1`,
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
      console.error("Get profile error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  static async updateProfile(req, res) {
    try {
      const userId = req.user.userId;
      const { name, age, city, dietary_preference } = req.body;

      const result = await pool.query(
        `UPDATE users
         SET name = COALESCE($1, name),
             age = COALESCE($2, age),
             city = COALESCE($3, city),
             dietary_preference = COALESCE($4, dietary_preference),
             updated_at = NOW()
         WHERE user_id = $5
         RETURNING user_id, name, email, age, city, dietary_preference`,
        [name, age, city, dietary_preference, userId],
      );

      res.json({
        success: true,
        message: "Profile updated successfully",
        data: result.rows[0],
      });
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }
}
module.exports = AuthController;
