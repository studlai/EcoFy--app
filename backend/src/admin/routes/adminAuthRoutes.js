// adminAuthRoutes.js
// admin authentication and account management routes
// login is public, everything else requires admin or super admin access
// super admins can create new admin accounts and deactivate existing ones

const express = require("express");
const router = express.Router();
const AdminAuthController = require("../controllers/adminAuthController");
const { verifyAdmin, requireSuperAdmin } = require("../middleware/adminAuth");

/**
 * @route   POST /api/admin/auth/login
 * @desc    Admin login
 * @access  Public
 */
router.post("/login", AdminAuthController.login);

/**
 * @route   GET /api/admin/auth/profile
 * @desc    Get admin profile
 * @access  Private (Admin)
 */
router.get("/profile", verifyAdmin, AdminAuthController.getProfile);

/**
 * @route   POST /api/admin/auth/create
 * @desc    Create new admin
 * @access  Private (Super Admin only)
 */
router.post(
  "/create",
  verifyAdmin,
  requireSuperAdmin,
  AdminAuthController.createAdmin,
);

/**
 * @route   GET /api/admin/auth/all
 * @desc    Get all admins
 * @access  Private (Super Admin only)
 */
router.get(
  "/all",
  verifyAdmin,
  requireSuperAdmin,
  AdminAuthController.getAllAdmins,
);

/**
 * @route   PUT /api/admin/auth/deactivate/:adminId
 * @desc    Deactivate an admin
 * @access  Private (Super Admin only)
 */
router.put(
  "/deactivate/:adminId",
  verifyAdmin,
  requireSuperAdmin,
  AdminAuthController.deactivateAdmin,
);

module.exports = router;
