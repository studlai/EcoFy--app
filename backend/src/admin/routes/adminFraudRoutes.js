const express = require("express");
const router = express.Router();
const AdminFraudController = require("../controllers/adminFraudController");
const { verifyAdmin, requirePermission } = require("../middleware/adminAuth");

// All fraud routes require admin authentication and review_fraud permission
router.use(verifyAdmin);
router.use(requirePermission("can_review_fraud"));

/**
 * @route   GET /api/admin/fraud/alerts
 * @desc    Get all fraud alerts with optional filters
 * @query   status (pending/investigating/resolved/false_positive)
 * @query   severity (low/medium/high/critical)
 * @query   limit (default: 50)
 * @query   offset (default: 0)
 * @access  Private (Admin with review_fraud permission)
 */
router.get("/alerts", AdminFraudController.getFraudAlerts);

/**
 * @route   GET /api/admin/fraud/alerts/:alertId
 * @desc    Get fraud alert details
 * @access  Private (Admin with review_fraud permission)
 */
router.get("/alerts/:alertId", AdminFraudController.getFraudAlertDetails);

/**
 * @route   POST /api/admin/fraud/check-user/:userId
 * @desc    Manually trigger fraud check on a user
 * @access  Private (Admin with review_fraud permission)
 */
router.post("/check-user/:userId", AdminFraudController.checkUserForFraud);

/**
 * @route   POST /api/admin/fraud/resolve/:alertId
 * @desc    Resolve a fraud alert
 * @body    { resolution, notes, user_action }
 * @access  Private (Admin with review_fraud permission)
 */
router.post("/resolve/:alertId", AdminFraudController.resolveFraudAlert);

/**
 * @route   GET /api/admin/fraud/statistics
 * @desc    Get fraud detection statistics
 * @access  Private (Admin with review_fraud permission)
 */
router.get("/statistics", AdminFraudController.getFraudStatistics);

module.exports = router;
