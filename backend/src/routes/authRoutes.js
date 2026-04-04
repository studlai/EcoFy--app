const express = require("express");
const router = express.Router();
const AuthController = require("../controllers/authController");
const { protect } = require("../middleware/auth");

// Public routes
router.post("/register", AuthController.register);
router.post("/login", AuthController.login);

// Protected routes
router.get("/profile", protect, AuthController.getProfile);
router.put("/profile", protect, AuthController.updateProfile);

module.exports = router;
