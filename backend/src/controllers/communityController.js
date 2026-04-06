// communityController.js
// handles the social/community features of the app
// users can share eco achievements, react to posts, see city rankings, and trending habits
// city comparison caches weekly stats so we dont recompute every time

const pool = require("../config/database");

// get community feed posts for a specific city or show the global feed
const getFeed = async (req, res) => {
  try {
    const { city, limit = 20, offset = 0 } = req.query;
    const userId = req.user.userId;

    let query, params;

    if (city && city !== "all") {
      query = `
        SELECT
          cp.post_id, cp.post_type, cp.content, cp.carbon_saved,
          cp.tokens_earned, cp.city, cp.reactions_count, cp.created_at,
          u.name, u.city AS user_city,
          EXISTS(
            SELECT 1 FROM post_reactions pr
            WHERE pr.post_id = cp.post_id AND pr.user_id = $3
          ) AS user_reacted
        FROM community_posts cp
        JOIN users u ON u.user_id = cp.user_id
        WHERE cp.city = $1
        ORDER BY cp.created_at DESC
        LIMIT $2 OFFSET $4
      `;
      params = [city, parseInt(limit), userId, parseInt(offset)];
    } else {
      query = `
        SELECT
          cp.post_id, cp.post_type, cp.content, cp.carbon_saved,
          cp.tokens_earned, cp.city, cp.reactions_count, cp.created_at,
          u.name, u.city AS user_city,
          EXISTS(
            SELECT 1 FROM post_reactions pr
            WHERE pr.post_id = cp.post_id AND pr.user_id = $2
          ) AS user_reacted
        FROM community_posts cp
        JOIN users u ON u.user_id = cp.user_id
        ORDER BY cp.created_at DESC
        LIMIT $1 OFFSET $3
      `;
      params = [parseInt(limit), userId, parseInt(offset)];
    }

    const result = await pool.query(query, params);

    res.json({
      success: true,
      posts: result.rows.map((row) => ({
        id: row.post_id,
        type: row.post_type,
        content: row.content,
        carbonSaved: parseFloat(row.carbon_saved) || 0,
        tokensEarned: row.tokens_earned || 0,
        city: row.city,
        reactionsCount: row.reactions_count || 0,
        userReacted: row.user_reacted || false,
        createdAt: row.created_at,
        author: {
          firstName: (row.name || "").split(" ")[0] || "",
          lastName: (row.name || "").split(" ").slice(1).join(" ") || "",
          city: row.user_city || "",
        },
      })),
    });
  } catch (err) {
    console.error("Feed fetch error:", err);
    res.status(500).json({ success: false, message: "Could not load feed" });
  }
};

// share an eco achievement to the community feed
const createPost = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { postType, content, carbonSaved, tokensEarned, referenceId, referenceType } = req.body;

    if (!content || !postType) {
      return res.status(400).json({ success: false, message: "Content and post type required" });
    }

    const userRes = await pool.query("SELECT city FROM users WHERE user_id = $1", [userId]);
    const city = userRes.rows[0]?.city || "Unknown";

    const result = await pool.query(
      `INSERT INTO community_posts (user_id, post_type, content, carbon_saved, tokens_earned, reference_id, reference_type, city)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING post_id, created_at`,
      [userId, postType, content, carbonSaved || 0, tokensEarned || 0, referenceId || null, referenceType || null, city]
    );

    res.json({
      success: true,
      post: {
        id: result.rows[0].post_id,
        createdAt: result.rows[0].created_at,
      },
    });
  } catch (err) {
    console.error("Create post error:", err);
    res.status(500).json({ success: false, message: "Could not create post" });
  }
};

// toggle reaction on a post
const toggleReaction = async (req, res) => {
  try {
    const userId = req.user.userId;
    const postId = parseInt(req.params.postId);

    const existing = await pool.query(
      "SELECT reaction_id FROM post_reactions WHERE post_id = $1 AND user_id = $2",
      [postId, userId]
    );

    if (existing.rows.length > 0) {
      await pool.query("DELETE FROM post_reactions WHERE post_id = $1 AND user_id = $2", [postId, userId]);
      await pool.query("UPDATE community_posts SET reactions_count = GREATEST(reactions_count - 1, 0) WHERE post_id = $1", [postId]);
      return res.json({ success: true, reacted: false });
    } else {
      await pool.query(
        "INSERT INTO post_reactions (post_id, user_id) VALUES ($1, $2)",
        [postId, userId]
      );
      await pool.query("UPDATE community_posts SET reactions_count = reactions_count + 1 WHERE post_id = $1", [postId]);
      return res.json({ success: true, reacted: true });
    }
  } catch (err) {
    console.error("Reaction error:", err);
    res.status(500).json({ success: false, message: "Could not toggle reaction" });
  }
};

// all 7 UAE cities
const UAE_CITIES = [
  "Dubai", "Abu Dhabi", "Sharjah", "Ajman",
  "Ras Al Khaimah", "Fujairah", "Umm Al Quwain",
];

// compare all 7 UAE cities by their weekly carbon savings
// always recomputes from the habits table to stay accurate, then caches in city_weekly_stats
const getCityComparison = async (req, res) => {
  try {
    const weekStart = getWeekStart();

    // always compute fresh data so numbers stay current
    const freshData = await pool.query(`
      SELECT
        u.city,
        COUNT(DISTINCT u.user_id) AS active_users,
        COALESCE(SUM(h.carbon_saved), 0) AS total_carbon_saved,
        COUNT(h.habit_id) AS total_habits,
        COALESCE(SUM(h.tokens_earned), 0) AS total_tokens
      FROM users u
      LEFT JOIN habits h ON h.user_id = u.user_id
        AND h.logged_at >= $1
      WHERE u.city IS NOT NULL AND u.city != ''
      GROUP BY u.city
      ORDER BY total_carbon_saved DESC
    `, [weekStart]);

    // build a lookup from DB results
    const dbMap = {};
    for (const row of freshData.rows) {
      dbMap[row.city] = row;
    }

    // upsert cache for every city that has data
    for (const row of freshData.rows) {
      const avgPerUser = row.active_users > 0
        ? parseFloat(row.total_carbon_saved) / parseInt(row.active_users)
        : 0;

      await pool.query(`
        INSERT INTO city_weekly_stats (city, week_start, active_users, total_carbon_saved, total_habits, avg_carbon_per_user)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (city, week_start)
        DO UPDATE SET active_users = $3, total_carbon_saved = $4, total_habits = $5, avg_carbon_per_user = $6, updated_at = NOW()
      `, [row.city, weekStart, row.active_users, row.total_carbon_saved, row.total_habits, avgPerUser]);
    }

    // build final list with all 7 UAE cities (cities with no users still show up)
    const allCities = UAE_CITIES.map((cityName) => {
      const db = dbMap[cityName];
      const saved = db ? parseFloat(db.total_carbon_saved) || 0 : 0;
      const users = db ? parseInt(db.active_users) || 0 : 0;
      const habits = db ? parseInt(db.total_habits) || 0 : 0;
      return {
        city: cityName,
        activeUsers: users,
        totalCarbonSaved: saved,
        totalHabits: habits,
        avgPerUser: users > 0 ? parseFloat((saved / users).toFixed(2)) : 0,
      };
    });

    // sort by total carbon saved descending
    allCities.sort((a, b) => b.totalCarbonSaved - a.totalCarbonSaved);

    res.json({
      success: true,
      weekStart,
      cities: allCities.map((c, i) => ({ rank: i + 1, ...c })),
    });
  } catch (err) {
    console.error("City comparison error:", err);
    res.status(500).json({ success: false, message: "Could not load city comparison" });
  }
};

// trending challenges and habits in user's city
const getTrending = async (req, res) => {
  try {
    const { city } = req.query;

    const trendingHabits = await pool.query(`
      SELECT
        h.habit_action AS activity,
        h.habit_type AS category,
        COUNT(*) AS log_count,
        COUNT(DISTINCT h.user_id) AS user_count,
        COALESCE(SUM(h.carbon_saved), 0) AS total_saved,
        COALESCE(SUM(h.carbon_emitted), 0) AS total_emitted
      FROM habits h
      JOIN users u ON u.user_id = h.user_id
      WHERE u.city = $1
        AND h.logged_at >= $2
      GROUP BY h.habit_action, h.habit_type
      ORDER BY user_count DESC, log_count DESC
      LIMIT 5
    `, [city || "Dubai", getWeekStart()]);

    const trendingChallenges = await pool.query(`
      SELECT
        uc.challenge_id,
        COUNT(*) AS completions,
        COUNT(DISTINCT uc.user_id) AS participants
      FROM user_challenges uc
      JOIN users u ON u.user_id = uc.user_id
      WHERE u.city = $1
        AND uc.completed_at >= $2
      GROUP BY uc.challenge_id
      ORDER BY participants DESC
      LIMIT 5
    `, [city || "Dubai", getWeekStart()]);

    res.json({
      success: true,
      trendingHabits: trendingHabits.rows.map((r) => {
        const saved = parseFloat(r.total_saved) || 0;
        const emitted = parseFloat(r.total_emitted) || 0;
        // show carbon_saved for green activities, carbon_emitted for high-emission ones
        const displayValue = saved > 0 ? saved : emitted;
        return {
          activity: r.activity,
          category: r.category,
          logCount: parseInt(r.log_count),
          userCount: parseInt(r.user_count),
          totalSaved: displayValue,
        };
      }),
      trendingChallenges: trendingChallenges.rows.map((r) => ({
        challengeId: r.challenge_id,
        completions: parseInt(r.completions),
        participants: parseInt(r.participants),
      })),
    });
  } catch (err) {
    console.error("Trending error:", err);
    res.status(500).json({ success: false, message: "Could not load trending" });
  }
};

// get monday of current week
function getWeekStart() {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(now.setDate(diff));
  return monday.toISOString().split("T")[0];
}

module.exports = { getFeed, createPost, toggleReaction, getCityComparison, getTrending };
