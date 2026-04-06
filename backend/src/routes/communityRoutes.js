// communityRoutes.js
// social features: feed, posting achievements, reactions, city leaderboard, trending

const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/auth");
const {
  getFeed,
  createPost,
  toggleReaction,
  getCityComparison,
  getTrending,
} = require("../controllers/communityController");

router.use(protect);

router.get("/feed", getFeed);
router.post("/post", createPost);
router.post("/react/:postId", toggleReaction);
router.get("/city-comparison", getCityComparison);
router.get("/trending", getTrending);

module.exports = router;
