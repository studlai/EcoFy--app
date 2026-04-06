// habitController.js
// the core of the app, this is where users log their daily eco habits
// when a habit is logged it goes through several steps:
//   1. check category limit (max 3 per category per day to prevent abuse)
//   2. calculate carbon footprint using CarbonCalculator
//   3. determine verification score based on GPS/motion data
//   4. run fraud detection in the background
//   5. update streak, check carbon milestones, sync leaderboard
//   6. return everything to the app including any bonus events

const pool = require("../config/database");
const CarbonCalculator = require("../utils/carbonCalculator");
const FraudDetector = require("../utils/fraudDetection");

// streak milestones: bonus tokens awarded when users hit 7, 14, or 30 day streaks
const STREAK_MILESTONES = [
  { days: 7, tokens: 20, key: "streak_7" },
  { days: 14, tokens: 40, key: "streak_14" },
  { days: 30, tokens: 100, key: "streak_30" },
];

// carbon milestones: big achievements when cumulative savings reach 100/500/1000 kg
const CARBON_MILESTONES = [
  { kg: 100, tokens: 50, key: "carbon_100", label: "100 kg Saved! 🌿" },
  { kg: 500, tokens: 150, key: "carbon_500", label: "500 kg Saved! 🌍" },
  { kg: 1000, tokens: 300, key: "carbon_1000", label: "1 Tonne Saved! 🏆" },
];

// award tokens and log the transaction
async function awardBonusTokens(userId, amount, txType, description, client) {
  const db = client || pool;
  await db.query(
    `UPDATE users
     SET tokens     = COALESCE(tokens, 0)     + $1,
         eco_tokens = COALESCE(eco_tokens, 0) + $1
     WHERE user_id = $2`,
    [amount, userId],
  );
  await db.query(
    `INSERT INTO token_transactions
       (user_id, type, amount, description, source)
     VALUES ($1, $2, $3, $4, 'system')
     ON CONFLICT DO NOTHING`,
    [userId, txType, amount, description],
  );
}

// update streak, return { newStreak, bonusInfo }
// bonusInfo is non-null when a milestone (7/14/30) is hit for the first time
async function updateStreak(userId) {
  const { rows } = await pool.query(
    `INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_logged_at)
     VALUES ($1, 1, 1, CURRENT_DATE)
     ON CONFLICT (user_id) DO UPDATE
       SET current_streak = CASE
             WHEN user_streaks.last_logged_at = CURRENT_DATE - INTERVAL '1 day'
               THEN user_streaks.current_streak + 1
             WHEN user_streaks.last_logged_at = CURRENT_DATE
               THEN user_streaks.current_streak
             ELSE 1
           END,
           longest_streak = GREATEST(
             user_streaks.longest_streak,
             CASE
               WHEN user_streaks.last_logged_at = CURRENT_DATE - INTERVAL '1 day'
                 THEN user_streaks.current_streak + 1
               WHEN user_streaks.last_logged_at = CURRENT_DATE
                 THEN user_streaks.current_streak
               ELSE 1
             END
           ),
           last_logged_at = CURRENT_DATE,
           updated_at     = NOW()
     RETURNING current_streak`,
    [userId],
  );

  const newStreak = rows[0]?.current_streak ?? 1;

  // check if this streak hits a bonus milestone for the first time
  // (token_transactions acts as a record so we never double-award)
  let bonusInfo = null;
  for (const m of STREAK_MILESTONES) {
    if (newStreak === m.days) {
      const { rows: existing } = await pool.query(
        `SELECT id FROM token_transactions
         WHERE user_id = $1 AND type = 'streak_bonus' AND description LIKE $2
         LIMIT 1`,
        [userId, `%${m.key}%`],
      );
      if (existing.length === 0) {
        await awardBonusTokens(
          userId,
          m.tokens,
          "streak_bonus",
          `🔥 ${m.days}-day streak bonus! +${m.tokens} tokens (${m.key})`,
        );
        bonusInfo = {
          type: "streak",
          days: m.days,
          tokens: m.tokens,
          label: `🔥 ${m.days}-Day Streak!`,
          message: `You've logged for ${m.days} days in a row! Keep going!`,
        };
        break;
      }
    }
  }

  return { newStreak, bonusInfo };
}

// check carbon milestones, return array of new ones hit
async function checkCarbonMilestones(userId, currentCarbonSaved) {
  const newMilestones = [];

  for (const m of CARBON_MILESTONES) {
    if (currentCarbonSaved >= m.kg) {
      // try to insert. Fails silently if already recorded (UNIQUE constraint)
      const { rowCount } = await pool.query(
        `INSERT INTO milestones_reached (user_id, milestone_key, tokens_awarded)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, milestone_key) DO NOTHING`,
        [userId, m.key, m.tokens],
      );

      if (rowCount > 0) {
        await awardBonusTokens(
          userId,
          m.tokens,
          "milestone_badge",
          `${m.label} , ${m.kg} kg CO₂ saved milestone! +${m.tokens} tokens`,
        );
        newMilestones.push({
          type: "carbon_milestone",
          key: m.key,
          kg: m.kg,
          tokens: m.tokens,
          label: m.label,
          message: `You've saved ${m.kg >= 1000 ? "1 tonne" : m.kg + " kg"} of CO₂!`,
        });
      }
    }
  }

  return newMilestones;
}

// sync leaderboard row after each habit log
async function syncLeaderboard(userId, tokensEarned, carbonSaved) {
  try {
    await pool.query(
      `INSERT INTO leaderboards (user_id, eco_tokens, habits_logged, total_carbon_saved, updated_at)
       VALUES ($1, $2, 1, $3, NOW())
       ON CONFLICT (user_id) DO UPDATE
         SET eco_tokens         = leaderboards.eco_tokens         + EXCLUDED.eco_tokens,
             habits_logged      = leaderboards.habits_logged      + 1,
             total_carbon_saved = leaderboards.total_carbon_saved + EXCLUDED.total_carbon_saved,
             updated_at         = NOW()`,
      [userId, tokensEarned, carbonSaved],
    );
  } catch (err) {
    console.error("Leaderboard sync error (non-fatal):", err.message);
  }
}

class HabitController {
  // POST /api/habits/log
  static async logHabit(req, res) {
    try {
      const userId = req.user.userId;
      const {
        type,
        activity,
        distance_km,
        quantity_kg,
        duration_hours,
        gps_data,
        motion_data,
        notes,
      } = req.body;

      if (!type || !activity) {
        return res.status(400).json({
          success: false,
          message: "Type and activity are required",
        });
      }

      // limit logging to 3 per category per day so users cant spam the same type
      const MAX_LOGS_PER_CATEGORY = 3;

      const catCheck = await pool.query(
        `SELECT COUNT(*) AS cnt FROM habits
         WHERE user_id    = $1
           AND habit_type  = $2
           AND DATE(logged_at AT TIME ZONE 'Asia/Dubai') =
               (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Dubai')::date`,
        [userId, type],
      );

      const catLogsToday = parseInt(catCheck.rows[0]?.cnt ?? 0, 10);

      if (catLogsToday >= MAX_LOGS_PER_CATEGORY) {
        return res.status(409).json({
          success: false,
          code: "CATEGORY_LIMIT_REACHED",
          message: `You've already logged 3 ${type} habits today. Try a different category! 🌿`,
          category: type,
          logs_today: catLogsToday,
        });
      }

      // carbon calculation
      const carbonResult = CarbonCalculator.calculateCarbon({
        type,
        activity,
        distance_km,
        quantity_kg,
        duration_hours,
      });

      if (!carbonResult.success) {
        return res.status(400).json({
          success: false,
          message: carbonResult.message,
        });
      }

      // higher verification score if the user provided GPS or motion sensor data
      // this affects token rewards (verified habits get a 1.2x bonus)
      let verificationMethod = "manual";
      let verificationScore = 0.5;
      if (gps_data && motion_data) {
        verificationMethod = "gps_motion";
        verificationScore = 0.85;
      } else if (gps_data) {
        verificationMethod = "gps";
        verificationScore = 0.75;
      }

      const tokensEarned = CarbonCalculator.calculateTokens(
        carbonResult.carbon_saved,
        verificationScore,
      );
      const carbonImpact =
        carbonResult.carbon_emitted - carbonResult.carbon_saved;
      const verified = verificationScore >= 0.7;

      // save habit
      const result = await pool.query(
        `INSERT INTO habits
           (user_id, habit_type, habit_action, distance_km, logged_at, verified,
            carbon_emitted, carbon_saved, carbon_impact, tokens_earned,
            verification_method, verification_score)
         VALUES ($1,$2,$3,$4,NOW(),$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          userId,
          type,
          activity,
          distance_km || null,
          verified,
          carbonResult.carbon_emitted,
          carbonResult.carbon_saved,
          carbonImpact,
          tokensEarned,
          verificationMethod,
          verificationScore,
        ],
      );
      const habit = result.rows[0];

      // run fraud check after saving the habit (doesnt block the response)
      try {
        const fraudCheck = await FraudDetector.checkUserActivity(userId, {
          check_type: "habit_log",
          habit_id: habit.habit_id,
          habit_data: habit,
        });
        if (fraudCheck.is_suspicious && fraudCheck.confidence > 0.7) {
          console.log(`🚨 Fraud flag for user ${userId}`);
        }
      } catch (fraudErr) {
        console.error("Fraud detection error:", fraudErr.message);
      }

      // award base tokens
      await pool.query(
        `UPDATE users
         SET tokens     = COALESCE(tokens, 0)     + $1,
             eco_tokens = COALESCE(eco_tokens, 0) + $1
         WHERE user_id = $2`,
        [tokensEarned, userId],
      );

      try {
        await pool.query(
          `INSERT INTO token_transactions
             (user_id, type, amount, description, source, reference_id)
           VALUES ($1,'earned',$2,$3,'habit',$4)
           ON CONFLICT DO NOTHING`,
          [
            userId,
            tokensEarned,
            `Earned ${tokensEarned} tokens: ${activity} (${type})`,
            habit.habit_id,
          ],
        );
      } catch (txErr) {
        console.log("Token tx log skipped:", txErr.message);
      }

      // streak tracking + bonus tokens
      let streakInfo = { newStreak: 1, bonusInfo: null };
      try {
        streakInfo = await updateStreak(userId);
      } catch (streakErr) {
        console.error("Streak update error (non-fatal):", streakErr.message);
      }

      // carbon milestone badges
      let carbonMilestones = [];
      try {
        const { rows: cumulRows } = await pool.query(
          `SELECT COALESCE(SUM(carbon_saved), 0) AS total_saved
           FROM habits WHERE user_id = $1`,
          [userId],
        );
        const totalSaved = parseFloat(cumulRows[0]?.total_saved ?? 0);
        carbonMilestones = await checkCarbonMilestones(userId, totalSaved);
      } catch (milestoneErr) {
        console.error(
          "Milestone check error (non-fatal):",
          milestoneErr.message,
        );
      }

      await syncLeaderboard(userId, tokensEarned, carbonResult.carbon_saved);

      // combine all bonus events to send to the app
      const bonusEvents = [];
      if (streakInfo.bonusInfo) bonusEvents.push(streakInfo.bonusInfo);
      bonusEvents.push(...carbonMilestones);

      res.json({
        success: true,
        message: "Habit logged successfully",
        data: {
          habit,
          carbon_calculation: carbonResult,
          tokens_earned: tokensEarned,
          verification: {
            method: verificationMethod,
            score: verificationScore,
            verified,
          },
          streak: {
            current: streakInfo.newStreak,
          },
          bonus_events: bonusEvents,
        },
        tokens_earned: tokensEarned,
      });
    } catch (error) {
      console.error("Log habit error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  // GET /api/habits/daily-summary
  static async getDailySummary(req, res) {
    try {
      const userId = req.user.userId;
      const { date } = req.query;

      const habitsResult = await pool.query(
        `SELECT * FROM habits
         WHERE user_id = $1
           AND DATE(logged_at AT TIME ZONE 'Asia/Dubai') =
               (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Dubai')::date
         ORDER BY logged_at DESC`,
        [userId],
      );
      const targetDate = date || new Date().toISOString().split("T")[0];
      const habits = habitsResult.rows;

      const totalCarbonEmitted = habits.reduce(
        (sum, h) => sum + parseFloat(h.carbon_emitted || 0),
        0,
      );
      const totalCarbonSaved = habits.reduce(
        (sum, h) => sum + parseFloat(h.carbon_saved || 0),
        0,
      );
      const totalTokens = habits.reduce(
        (sum, h) => sum + parseInt(h.tokens_earned || 0),
        0,
      );
      const netCarbon = totalCarbonEmitted - totalCarbonSaved;
      const zone = CarbonCalculator.getCarbonZone(totalCarbonEmitted);

      const breakdown = {
        transport: { count: 0, carbon_saved: 0, carbon_emitted: 0 },
        food: { count: 0, carbon_saved: 0, carbon_emitted: 0 },
        energy: { count: 0, carbon_saved: 0, carbon_emitted: 0 },
        waste: { count: 0, carbon_saved: 0, carbon_emitted: 0 },
      };
      habits.forEach((habit) => {
        const cat = habit.habit_type;
        if (breakdown[cat]) {
          breakdown[cat].count++;
          breakdown[cat].carbon_saved += parseFloat(habit.carbon_saved || 0);
          breakdown[cat].carbon_emitted += parseFloat(
            habit.carbon_emitted || 0,
          );
        }
      });

      const { rows: streakRows } = await pool.query(
        `SELECT current_streak, longest_streak FROM user_streaks WHERE user_id = $1`,
        [userId],
      );
      const currentStreak = streakRows[0]?.current_streak ?? 0;

      res.json({
        success: true,
        data: {
          date: targetDate,
          summary: {
            total_habits: habits.length,
            total_carbon_emitted: parseFloat(totalCarbonEmitted.toFixed(2)),
            total_carbon_saved: parseFloat(totalCarbonSaved.toFixed(2)),
            net_carbon: parseFloat(netCarbon.toFixed(2)),
            total_carbon: parseFloat(netCarbon.toFixed(2)),
            total_tokens_earned: totalTokens,
            current_streak: currentStreak,
            zone: zone.zone,
            zone_status: zone.status,
            zone_message: zone.message,
          },
          breakdown,
          habits: habits.map((h) => ({
            habit_id: h.habit_id,
            type: h.habit_type,
            activity: h.habit_action,
            carbon_saved: parseFloat(h.carbon_saved),
            tokens_earned: h.tokens_earned,
            verified: h.verified,
            logged_at: h.logged_at,
          })),
        },
        total_carbon: parseFloat(netCarbon.toFixed(2)),
        summary: { net_carbon: parseFloat(netCarbon.toFixed(2)) },
      });
    } catch (error) {
      console.error("Daily summary error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  // GET /api/habits/weekly-summary
  static async getWeeklySummary(req, res) {
    try {
      const userId = req.user.userId;

      const result = await pool.query(
        `SELECT
           DATE(logged_at AT TIME ZONE 'Asia/Dubai') AS day,
           SUM(carbon_emitted - carbon_saved)        AS total_carbon,
           SUM(carbon_saved)                         AS carbon_saved,
           COUNT(*)                                  AS habits_count,
           SUM(tokens_earned)                        AS tokens_earned
         FROM habits
         WHERE user_id = $1
           AND logged_at >= NOW() - INTERVAL '7 days'
         GROUP BY DATE(logged_at AT TIME ZONE 'Asia/Dubai')
         ORDER BY day ASC`,
        [userId],
      );

      res.json({
        success: true,
        daily_scores: result.rows,
        data: { daily_scores: result.rows },
      });
    } catch (error) {
      console.error("Weekly summary error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  // GET /api/habits/history
  static async getHistory(req, res) {
    try {
      const userId = req.user.userId;
      const { limit = 50, offset = 0 } = req.query;

      const result = await pool.query(
        `SELECT * FROM habits
         WHERE user_id = $1
         ORDER BY logged_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset],
      );

      res.json({
        success: true,
        data: { habits: result.rows, count: result.rows.length },
      });
    } catch (error) {
      console.error("Get history error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  // GET /api/habits/activities/:type
  static async getActivities(req, res) {
    try {
      const { type } = req.params;
      const activities = CarbonCalculator.getActivitiesByType(type);

      if (Object.keys(activities).length === 0) {
        return res.status(404).json({
          success: false,
          message: `No activities found for type: ${type}`,
        });
      }

      res.json({ success: true, data: { type, activities } });
    } catch (error) {
      console.error("Get activities error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }
}

module.exports = HabitController;
