// adminChallengeController.js
// CRUD operations for eco challenges from the admin panel
// challenges are location based (lat/lng + city) and can be filtered by type
// participant count is calculated via a LEFT JOIN on user_challenges

const pool = require("../../config/database");
const { logAdminActivity } = require("../middleware/adminAuth");

class AdminChallengeController {
  // list all challenges with their participant counts
  static async getAllChallenges(req, res) {
    try {
      const result = await pool.query(
        `SELECT c.challenge_id, c.title, c.description, c.challenge_type,
                c.difficulty, c.location_name, c.city, c.tokens_reward,
                c.points_reward, c.start_date, c.end_date, c.is_active,
                c.created_at,
                COUNT(uc.user_id) as participant_count
         FROM challenges c
         LEFT JOIN user_challenges uc ON c.challenge_id = uc.challenge_id
         GROUP BY c.challenge_id
         ORDER BY c.created_at DESC`,
      );

      res.json({
        success: true,
        data: {
          challenges: result.rows,
          total: result.rows.length,
        },
      });
    } catch (error) {
      console.error("Get all challenges error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Create new challenge
   */
  static async createChallenge(req, res) {
    try {
      const {
        title,
        description,
        challenge_type,
        difficulty,
        tokens_reward,
        points_reward,
        location_name,
        latitude,
        longitude,
        city,
        start_date,
        end_date,
      } = req.body;
      const adminId = req.admin.admin_id;

      // Validation
      if (!title || !description || !challenge_type || !difficulty) {
        return res.status(400).json({
          success: false,
          message:
            "Title, description, challenge_type, and difficulty are required",
        });
      }

      const result = await pool.query(
        `INSERT INTO challenges (
            title, description, challenge_type, difficulty,
            tokens_reward, points_reward, location_name,
            latitude, longitude, city, start_date, end_date, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING challenge_id, title, created_at`,
        [
          title,
          description,
          challenge_type,
          difficulty,
          tokens_reward || 50,
          points_reward || 100,
          location_name || null,
          latitude || null,
          longitude || null,
          city || null,
          start_date || null,
          end_date || null,
          adminId,
        ],
      );

      const newChallenge = result.rows[0];

      // Log activity
      await logAdminActivity(
        adminId,
        "challenge_created",
        "challenge",
        newChallenge.challenge_id,
        `Created challenge: ${title}`,
        req,
      );

      res.status(201).json({
        success: true,
        message: "Challenge created successfully",
        data: newChallenge,
      });
    } catch (error) {
      console.error("Create challenge error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Update challenge
   */
  static async updateChallenge(req, res) {
    try {
      const { challengeId } = req.params;
      const {
        title,
        description,
        challenge_type,
        difficulty,
        tokens_reward,
        points_reward,
        location_name,
        latitude,
        longitude,
        city,
        start_date,
        end_date,
        is_active,
      } = req.body;
      const adminId = req.admin.admin_id;

      const result = await pool.query(
        `UPDATE challenges
         SET title = COALESCE($1, title),
             description = COALESCE($2, description),
             challenge_type = COALESCE($3, challenge_type),
             difficulty = COALESCE($4, difficulty),
             tokens_reward = COALESCE($5, tokens_reward),
             points_reward = COALESCE($6, points_reward),
             location_name = COALESCE($7, location_name),
             latitude = COALESCE($8, latitude),
             longitude = COALESCE($9, longitude),
             city = COALESCE($10, city),
             start_date = COALESCE($11, start_date),
             end_date = COALESCE($12, end_date),
             is_active = COALESCE($13, is_active)
         WHERE challenge_id = $14
         RETURNING challenge_id, title`,
        [
          title,
          description,
          challenge_type,
          difficulty,
          tokens_reward,
          points_reward,
          location_name,
          latitude,
          longitude,
          city,
          start_date,
          end_date,
          is_active,
          challengeId,
        ],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Challenge not found",
        });
      }

      // Log activity
      await logAdminActivity(
        adminId,
        "challenge_updated",
        "challenge",
        challengeId,
        `Updated challenge: ${result.rows[0].title}`,
        req,
      );

      res.json({
        success: true,
        message: "Challenge updated successfully",
      });
    } catch (error) {
      console.error("Update challenge error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }

  /**
   * Delete challenge
   */
  static async deleteChallenge(req, res) {
    try {
      const { challengeId } = req.params;
      const adminId = req.admin.admin_id;

      const result = await pool.query(
        `DELETE FROM challenges
         WHERE challenge_id = $1
         RETURNING title`,
        [challengeId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Challenge not found",
        });
      }

      // Log activity
      await logAdminActivity(
        adminId,
        "challenge_deleted",
        "challenge",
        challengeId,
        `Deleted challenge: ${result.rows[0].title}`,
        req,
      );

      res.json({
        success: true,
        message: "Challenge deleted successfully",
      });
    } catch (error) {
      console.error("Delete challenge error:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
        error: error.message,
      });
    }
  }
}

module.exports = AdminChallengeController;
