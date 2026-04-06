// adminAnalyticsRoutes.js
// routes for the analytics page in the admin panel
// provides global stats, city breakdowns, challenge analytics, real time data, and chart data
// all routes require admin login and the can_view_analytics permission

const express = require("express");
const router = express.Router();
const AdminAnalyticsController = require("../controllers/adminAnalyticsController");
const { verifyAdmin, requirePermission } = require("../middleware/adminAuth");

// every route in this file needs admin auth + analytics permission
router.use(verifyAdmin);
router.use(requirePermission("can_view_analytics"));

/**
 * @route   GET /api/admin/analytics/global
 * @desc    Get global analytics overview
 * @access  Private (Admin with view_analytics permission)
 */
router.get("/global", AdminAnalyticsController.getGlobalAnalytics);

/**
 * @route   GET /api/admin/analytics/cities
 * @desc    Get analytics breakdown by city
 * @access  Private (Admin with view_analytics permission)
 */
router.get("/cities", AdminAnalyticsController.getCityAnalytics);

/**
 * @route   GET /api/admin/analytics/challenges
 * @desc    Get challenge completion analytics
 * @access  Private (Admin with view_analytics permission)
 */
router.get("/challenges", AdminAnalyticsController.getChallengeAnalytics);

/**
 * @route   GET /api/admin/analytics/real-time
 * @desc    Get real-time analytics
 * @access  Private (Admin with view_analytics permission)
 */
router.get("/real-time", AdminAnalyticsController.getRealTimeAnalytics);

/**
 * @route   GET /api/admin/analytics/charts/user-growth
 * @desc    Get user growth chart data (last 30 days)
 * @access  Private (Admin with view_analytics permission)
 */
router.get("/charts/user-growth", AdminAnalyticsController.getUserGrowthChart);

/**
 * @route   GET /api/admin/analytics/charts/carbon-impact
 * @desc    Get carbon impact chart data (last 30 days)
 * @access  Private (Admin with view_analytics permission)
 */
router.get(
  "/charts/carbon-impact",
  AdminAnalyticsController.getCarbonImpactChart,
);

module.exports = router;
