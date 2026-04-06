// adminAnalyticsController.js
// provides all the data for the admin dashboard and analytics page
// aggregates users, carbon saved, habits, challenges from PostgreSQL
// includes real time stats (last 5 min activity) and chart data (30 day trends)

const pool = require("../../config/database");
const { logAdminActivity } = require("../middleware/adminAuth");

class AdminAnalyticsController {
  // main dashboard stats: total users, carbon saved, tokens, habits, etc.
  static async getGlobalAnalytics(req, res) {
    try {
      // Total users
      const totalUsersResult = await pool.query(
        "SELECT COUNT(*) as count FROM users",
      );
      const totalUsers = parseInt(totalUsersResult.rows[0].count);

      // Active users (logged in within last 7 days)
      const activeUsersResult = await pool.query(
        `SELECT COUNT(*) as count FROM users 
                 WHERE last_login >= NOW() - INTERVAL '7 days'`,
      );
      const activeUsers = parseInt(activeUsersResult.rows[0].count);

      // Total carbon saved
      const carbonSavedResult = await pool.query(
        `SELECT SUM(ABS(carbon_impact)) as total 
                 FROM habits 
                 WHERE carbon_impact < 0 AND verified = true`,
      );
      const totalCarbonSaved = parseFloat(carbonSavedResult.rows[0].total || 0);

      // Total tokens distributed
      const tokensResult = await pool.query(
        "SELECT SUM(eco_tokens) as total FROM users",
      );
      const totalTokens = parseInt(tokensResult.rows[0].total || 0);

      // Total habits logged
      const habitsResult = await pool.query(
        "SELECT COUNT(*) as count FROM habits",
      );
      const totalHabits = parseInt(habitsResult.rows[0].count);

      // Verified habits
      const verifiedHabitsResult = await pool.query(
        "SELECT COUNT(*) as count FROM habits WHERE verified = true",
      );
      const verifiedHabits = parseInt(verifiedHabitsResult.rows[0].count);

      // Challenges completed
      const challengesResult = await pool.query(
        `SELECT COUNT(*) as count FROM user_challenges 
                 WHERE status = 'completed'`,
      );
      const challengesCompleted = parseInt(challengesResult.rows[0].count || 0);

      // Growth metrics (last 30 days)
      const newUsersResult = await pool.query(
        `SELECT COUNT(*) as count FROM users 
                 WHERE created_at >= NOW() - INTERVAL '30 days'`,
      );
      const newUsersLast30Days = parseInt(newUsersResult.rows[0].count);

      res.json({
        success: true,
        data: {
          overview: {
            total_users: totalUsers,
            active_users: activeUsers,
            new_users_last_30_days: newUsersLast30Days,
            total_carbon_saved_kg: totalCarbonSaved.toFixed(2),
            total_eco_tokens: totalTokens,
            total_habits_logged: totalHabits,
            verified_habits: verifiedHabits,
            challenges_completed: challengesCompleted,
            verification_rate:
              totalHabits > 0
                ? ((verifiedHabits / totalHabits) * 100).toFixed(2)
                : 0,
          },
          engagement: {
            active_user_rate:
              totalUsers > 0
                ? ((activeUsers / totalUsers) * 100).toFixed(2)
                : 0,
            avg_habits_per_user:
              totalUsers > 0 ? (totalHabits / totalUsers).toFixed(2) : 0,
          },
        },
      });
    } catch (error) {
      console.error("Get global analytics error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  // breaks down stats by city for the pie chart and comparison table
  static async getCityAnalytics(req, res) {
    try {
      const result = await pool.query(
        `SELECT 
                    u.city,
                    COUNT(DISTINCT u.user_id) as total_users,
                    COUNT(DISTINCT CASE WHEN u.last_login >= NOW() - INTERVAL '7 days' 
                        THEN u.user_id END) as active_users,
                    SUM(u.eco_tokens) as total_tokens,
                    SUM(ABS(h.carbon_impact)) FILTER (WHERE h.carbon_impact < 0) as carbon_saved,
                    COUNT(h.habit_id) as total_habits,
                    AVG(u.total_points) as avg_points_per_user
                FROM users u
                LEFT JOIN habits h ON u.user_id = h.user_id
                GROUP BY u.city
                ORDER BY total_users DESC`,
      );

      const cities = result.rows.map((row) => ({
        city: row.city,
        total_users: parseInt(row.total_users),
        active_users: parseInt(row.active_users),
        total_tokens: parseInt(row.total_tokens || 0),
        carbon_saved_kg: parseFloat(row.carbon_saved || 0).toFixed(2),
        total_habits: parseInt(row.total_habits),
        avg_points_per_user: parseFloat(row.avg_points_per_user || 0).toFixed(
          2,
        ),
      }));

      res.json({
        success: true,
        data: {
          cities,
          total_cities: cities.length,
        },
      });
    } catch (error) {
      console.error("Get city analytics error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Get challenge analytics
   */
  static async getChallengeAnalytics(req, res) {
    try {
      // Total challenges
      const totalChallengesResult = await pool.query(
        "SELECT COUNT(*) as count FROM challenges WHERE is_active = true",
      );
      const totalChallenges = parseInt(
        totalChallengesResult.rows[0].count || 0,
      );

      // Challenge completion data
      const completionData = await pool.query(
        `SELECT 
                    c.challenge_id,
                    c.title,
                    c.difficulty,
                    c.tokens_reward,
                    c.city,
                    COUNT(uc.user_challenge_id) as total_attempts,
                    COUNT(CASE WHEN uc.status = 'completed' THEN 1 END) as completed,
                    COUNT(CASE WHEN uc.status = 'in_progress' THEN 1 END) as in_progress,
                    COUNT(CASE WHEN uc.status = 'failed' THEN 1 END) as failed
                FROM challenges c
                LEFT JOIN user_challenges uc ON c.challenge_id = uc.challenge_id
                WHERE c.is_active = true
                GROUP BY c.challenge_id, c.title, c.difficulty, c.tokens_reward, c.city
                ORDER BY total_attempts DESC
                LIMIT 20`,
      );

      const challenges = completionData.rows.map((row) => ({
        challenge_id: row.challenge_id,
        title: row.title,
        difficulty: row.difficulty,
        tokens_reward: row.tokens_reward,
        city: row.city,
        total_attempts: parseInt(row.total_attempts),
        completed: parseInt(row.completed),
        in_progress: parseInt(row.in_progress),
        failed: parseInt(row.failed),
        completion_rate:
          row.total_attempts > 0
            ? ((row.completed / row.total_attempts) * 100).toFixed(2)
            : 0,
      }));

      res.json({
        success: true,
        data: {
          total_active_challenges: totalChallenges,
          challenges,
        },
      });
    } catch (error) {
      console.error("Get challenge analytics error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  // real time data: who's active right now, what happened today, last 10 habits
  static async getRealTimeAnalytics(req, res) {
    try {
      // Active users right now (last 5 minutes)
      const activeNowResult = await pool.query(
        `SELECT COUNT(DISTINCT user_id) as count 
                 FROM habits 
                 WHERE logged_at >= NOW() - INTERVAL '5 minutes'`,
      );
      const activeNow = parseInt(activeNowResult.rows[0].count);

      // Habits logged today
      const habitsTodayResult = await pool.query(
        `SELECT COUNT(*) as count 
                 FROM habits 
                 WHERE DATE(logged_at) = CURRENT_DATE`,
      );
      const habitsToday = parseInt(habitsTodayResult.rows[0].count);

      // Carbon saved today
      const carbonTodayResult = await pool.query(
        `SELECT SUM(ABS(carbon_impact)) as total 
                 FROM habits 
                 WHERE DATE(logged_at) = CURRENT_DATE 
                   AND carbon_impact < 0 
                   AND verified = true`,
      );
      const carbonSavedToday = parseFloat(carbonTodayResult.rows[0].total || 0);

      // Challenges completed today
      const challengesTodayResult = await pool.query(
        `SELECT COUNT(*) as count 
                 FROM user_challenges 
                 WHERE DATE(completed_at) = CURRENT_DATE 
                   AND status = 'completed'`,
      );
      const challengesToday = parseInt(
        challengesTodayResult.rows[0].count || 0,
      );

      // Recent activity (last 10 habits)
      const recentActivityResult = await pool.query(
        `SELECT 
                    h.habit_id,
                    u.name as user_name,
                    u.city,
                    h.habit_type,
                    h.habit_action,
                    h.carbon_impact,
                    h.verified,
                    h.logged_at
                 FROM habits h
                 JOIN users u ON h.user_id = u.user_id
                 ORDER BY h.logged_at DESC
                 LIMIT 10`,
      );

      const recentActivity = recentActivityResult.rows;

      res.json({
        success: true,
        data: {
          active_users_now: activeNow,
          habits_logged_today: habitsToday,
          carbon_saved_today_kg: carbonSavedToday.toFixed(2),
          challenges_completed_today: challengesToday,
          recent_activity: recentActivity,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("Get real-time analytics error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Get user growth chart data (last 30 days)
   */
  static async getUserGrowthChart(req, res) {
    try {
      const result = await pool.query(
        `SELECT 
                    DATE(created_at) as date,
                    COUNT(*) as new_users
                 FROM users
                 WHERE created_at >= NOW() - INTERVAL '30 days'
                 GROUP BY DATE(created_at)
                 ORDER BY date ASC`,
      );

      const chartData = result.rows.map((row) => ({
        date: row.date,
        new_users: parseInt(row.new_users),
      }));

      res.json({
        success: true,
        data: {
          chart_data: chartData,
          total_new_users: chartData.reduce(
            (sum, day) => sum + day.new_users,
            0,
          ),
        },
      });
    } catch (error) {
      console.error("Get user growth chart error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Get carbon impact chart data (last 30 days)
   */
  static async getCarbonImpactChart(req, res) {
    try {
      const result = await pool.query(
        `SELECT 
                    DATE(logged_at) as date,
                    SUM(ABS(carbon_impact)) FILTER (WHERE carbon_impact < 0) as carbon_saved,
                    SUM(carbon_impact) FILTER (WHERE carbon_impact > 0) as carbon_emitted,
                    COUNT(*) as total_habits
                 FROM habits
                 WHERE logged_at >= NOW() - INTERVAL '30 days'
                 GROUP BY DATE(logged_at)
                 ORDER BY date ASC`,
      );

      const chartData = result.rows.map((row) => ({
        date: row.date,
        carbon_saved_kg: parseFloat(row.carbon_saved || 0).toFixed(2),
        carbon_emitted_kg: parseFloat(row.carbon_emitted || 0).toFixed(2),
        total_habits: parseInt(row.total_habits),
      }));

      res.json({
        success: true,
        data: {
          chart_data: chartData,
          total_carbon_saved: chartData
            .reduce((sum, day) => sum + parseFloat(day.carbon_saved_kg), 0)
            .toFixed(2),
        },
      });
    } catch (error) {
      console.error("Get carbon impact chart error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }
}

module.exports = AdminAnalyticsController;
