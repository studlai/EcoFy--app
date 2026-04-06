// adminUserRoutes.js
// user management routes for the admin panel
// admins can list users, search, view details, and moderate accounts (ban/suspend/unban)
// banning a user blocks them from logging in, suspending is temporary with an end date

const express = require("express");
const router = express.Router();
const AdminUserController = require("../controllers/adminUserController");
const { verifyAdmin } = require("../middleware/adminAuth");

/**
 * @route   GET /api/admin/users
 * @desc    Get all users with pagination
 * @access  Private (Admin)
 */
router.get("/", verifyAdmin, AdminUserController.getAllUsers);

/**
 * @route   GET /api/admin/users/search
 * @desc    Search users
 * @access  Private (Admin)
 */
router.get("/search", verifyAdmin, AdminUserController.searchUsers);

/**
 * @route   GET /api/admin/users/:userId
 * @desc    Get user details
 * @access  Private (Admin)
 */
router.get("/:userId", verifyAdmin, AdminUserController.getUserDetails);

/**
 * @route   POST /api/admin/users/:userId/ban
 * @desc    Ban a user
 * @access  Private (Admin)
 */
router.post("/:userId/ban", verifyAdmin, AdminUserController.banUser);

/**
 * @route   POST /api/admin/users/:userId/suspend
 * @desc    Suspend a user temporarily
 * @access  Private (Admin)
 */
router.post("/:userId/suspend", verifyAdmin, AdminUserController.suspendUser);

/**
 * @route   POST /api/admin/users/:userId/unban
 * @desc    Unban/unsuspend a user
 * @access  Private (Admin)
 */
router.post("/:userId/unban", verifyAdmin, AdminUserController.unbanUser);

module.exports = router;
