// adminChallengeRoutes.js
// crud routes for managing challenges from the admin panel
// admins can create, update, and delete challenges that show up in the mobile app

const express = require("express");
const router = express.Router();
const AdminChallengeController = require("../controllers/adminChallengeController");
const { verifyAdmin } = require("../middleware/adminAuth");

/**
 * @route   GET /api/admin/challenges
 * @desc    Get all challenges
 * @access  Private (Admin)
 */
router.get("/", verifyAdmin, AdminChallengeController.getAllChallenges);

/**
 * @route   POST /api/admin/challenges
 * @desc    Create new challenge
 * @access  Private (Admin)
 */
router.post("/", verifyAdmin, AdminChallengeController.createChallenge);

/**
 * @route   PUT /api/admin/challenges/:challengeId
 * @desc    Update challenge
 * @access  Private (Admin)
 */
router.put(
  "/:challengeId",
  verifyAdmin,
  AdminChallengeController.updateChallenge,
);

/**
 * @route   DELETE /api/admin/challenges/:challengeId
 * @desc    Delete challenge
 * @access  Private (Admin)
 */
router.delete(
  "/:challengeId",
  verifyAdmin,
  AdminChallengeController.deleteChallenge,
);

module.exports = router;
