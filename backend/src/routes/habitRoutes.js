// habitRoutes.js
// routes for logging habits, viewing history, and daily/weekly summaries
// the /user/:userId endpoint is unauthenticated because the ML service calls it directly

const express = require("express");
const router = express.Router();
const HabitController = require("../controllers/habitController");
const { protect } = require("../middleware/auth");

router.post("/log", protect, HabitController.logHabit);
router.get("/history", protect, HabitController.getHistory);
router.get("/daily-summary", protect, HabitController.getDailySummary);
router.get("/activities/:type", protect, HabitController.getActivities);

// aggregated daily habits broken down by category, used by the ML trend predictor
// called by Flask directly so no auth needed here
router.get("/user/:userId", async (req, res) => {
  try {
    const pool = req.app.get("pool");
    const userId = parseInt(req.params.userId);
    const days = parseInt(req.query.days) || 90;

    if (!userId) {
      return res.status(400).json({ success: false, message: "userId is required" });
    }

    const result = await pool.query(
      `SELECT
        DATE(logged_at AT TIME ZONE 'Asia/Dubai') AS date,
        EXTRACT(DOW FROM logged_at AT TIME ZONE 'Asia/Dubai')::int AS day_of_week,
        EXTRACT(MONTH FROM logged_at AT TIME ZONE 'Asia/Dubai')::int AS month,
        CASE WHEN EXTRACT(DOW FROM logged_at AT TIME ZONE 'Asia/Dubai') IN (5, 6) THEN 1 ELSE 0 END AS is_weekend,
        COALESCE(SUM(CASE WHEN habit_type = 'transport' THEN carbon_emitted ELSE 0 END), 0) AS transport_co2,
        COALESCE(SUM(CASE WHEN habit_type = 'food' THEN carbon_emitted ELSE 0 END), 0) AS food_co2,
        COALESCE(SUM(CASE WHEN habit_type = 'energy' THEN carbon_emitted ELSE 0 END), 0) AS energy_co2,
        COALESCE(SUM(carbon_emitted), 0) AS total_co2
       FROM habits
       WHERE user_id = $1
         AND logged_at >= NOW() - ($2 * INTERVAL '1 day')
       GROUP BY DATE(logged_at AT TIME ZONE 'Asia/Dubai'),
                EXTRACT(DOW FROM logged_at AT TIME ZONE 'Asia/Dubai'),
                EXTRACT(MONTH FROM logged_at AT TIME ZONE 'Asia/Dubai')
       ORDER BY date ASC`,
      [userId, days],
    );

    res.json(
      result.rows.map((r) => ({
        date: r.date,
        day_of_week: parseInt(r.day_of_week),
        month: parseInt(r.month),
        is_weekend: parseInt(r.is_weekend),
        transport_co2: parseFloat(r.transport_co2) || 0,
        food_co2: parseFloat(r.food_co2) || 0,
        energy_co2: parseFloat(r.energy_co2) || 0,
        total_co2: parseFloat(r.total_co2) || 0,
      })),
    );
  } catch (error) {
    console.error("User habits for ML error:", error);
    res.status(500).json([]);
  }
});

router.get("/weekly-summary", protect, async (req, res) => {
  try {
    const pool = req.app.get("pool");
    const userId = req.user.userId;

    const result = await pool.query(
      `SELECT
        DATE(logged_at AT TIME ZONE 'Asia/Dubai') as date,
        SUM(carbon_emitted) as total_carbon_emitted,
        SUM(carbon_saved) as total_carbon_saved,
        SUM(carbon_emitted) - SUM(carbon_saved) as total_carbon,
        SUM(tokens_earned) as total_tokens,
        COUNT(*) as habit_count
       FROM habits
       WHERE user_id = $1
         AND logged_at >= NOW() - INTERVAL '7 days'
       GROUP BY DATE(logged_at AT TIME ZONE 'Asia/Dubai')
       ORDER BY date ASC`,
      [userId],
    );

    const daily_scores = result.rows.map((row) => ({
      date: row.date,
      total_carbon: parseFloat(row.total_carbon) || 0,
      total_carbon_emitted: parseFloat(row.total_carbon_emitted) || 0,
      total_carbon_saved: parseFloat(row.total_carbon_saved) || 0,
      total_tokens: parseInt(row.total_tokens) || 0,
      habit_count: parseInt(row.habit_count) || 0,
    }));

    res.json({
      success: true,
      data: {
        daily_scores,
        total_days: daily_scores.length,
      },
    });
  } catch (error) {
    console.error("Weekly summary error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

module.exports = router;
