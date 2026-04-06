// ai.js
// routes that connect to the Flask ML service for AI features
// three main endpoints:
//   /recommendations/:userId  - get personalized eco tips based on habit history
//   /carbon-trend/:userId     - predict next 7 days carbon footprint
//   /predict-carbon-source    - classify which category contributes most to emissions
// all predictions are saved to the database so we can show them later without re calling ML

const express = require("express");
const router = express.Router();
const { mlServiceClient, logMLRequest } = require("../config/mlService");

// fetch recent habits and transform them into the format the ML models expect
async function getUserHabits(pool, userId, days = 14) {
  try {
    const result = await pool.query(
      `SELECT
        habit_type,
        habit_action,
        carbon_impact,
        carbon_saved,
        carbon_emitted,
        distance_km,
        logged_at,
        CASE WHEN EXTRACT(DOW FROM logged_at) IN (0, 6) THEN 1 ELSE 0 END as is_weekend
      FROM habits
      WHERE user_id = $1
      AND logged_at >= NOW() - INTERVAL '${days} days'
      ORDER BY logged_at DESC`,
      [userId],
    );

    return result.rows.map((row) => {
      let transport_mode = "car";
      if (row.habit_type === "transport") {
        transport_mode = row.habit_action || "car";
      }

      let meal_type = "meat";
      if (row.habit_type === "food") {
        if (
          row.habit_action === "vegetables" ||
          row.habit_action === "vegetarian"
        ) {
          meal_type = "vegetarian";
        } else if (row.habit_action === "vegan") {
          meal_type = "vegan";
        }
      }

      const carbon_emitted = parseFloat(row.carbon_emitted) || 0;
      const carbon_impact = parseFloat(row.carbon_impact) || 0;

      let transport_carbon = 0;
      let food_carbon = 0;
      let energy_carbon = 0;

      if (row.habit_type === "transport") {
        transport_carbon = Math.abs(carbon_emitted) || Math.abs(carbon_impact);
      } else if (row.habit_type === "food") {
        food_carbon = Math.abs(carbon_emitted) || Math.abs(carbon_impact);
      } else if (row.habit_type === "energy") {
        energy_carbon = Math.abs(carbon_emitted) || Math.abs(carbon_impact);
      }

      return {
        date: row.logged_at ? row.logged_at.toISOString().split("T")[0] : null,
        transport_mode: transport_mode,
        meal_type: meal_type,
        distance_km: parseFloat(row.distance_km) || 0,
        energy_kwh: row.habit_type === "energy" ? Math.abs(carbon_emitted) : 0,
        transport_carbon: transport_carbon,
        food_carbon: food_carbon,
        energy_carbon: energy_carbon,
        shopping_frequency: 0,
        is_weekend: row.is_weekend || 0,
      };
    });
  } catch (error) {
    console.error("Error fetching user habits:", error);
    throw error;
  }
}

// get the last N days of total carbon emissions, used as input for the trend model
async function getRecentCarbonScores(pool, userId, days = 7) {
  try {
    const result = await pool.query(
      `SELECT
        DATE(logged_at) as habit_date,
        SUM(ABS(carbon_emitted)) as total_carbon
      FROM habits
      WHERE user_id = $1
      AND logged_at >= NOW() - INTERVAL '${days} days'
      GROUP BY DATE(logged_at)
      ORDER BY habit_date DESC`,
      [userId],
    );

    return result.rows.map((row) => parseFloat(row.total_carbon) || 0);
  } catch (error) {
    console.error("Error fetching carbon scores:", error);
    throw error;
  }
}

// sends the users last 14 days of habits to Flask and gets back personalized recommendations
router.get("/recommendations/:userId", async (req, res) => {
  const { userId } = req.params;
  const pool = req.app.get("pool");
  const startTime = Date.now();

  try {
    console.log(`Generating recommendations for user ${userId}`);

    const habits = await getUserHabits(pool, userId, 14);

    if (habits.length === 0) {
      return res.status(400).json({
        success: false,
        error: "No habit data found. Please log some activities first.",
      });
    }

    console.log(`Found ${habits.length} habits for analysis`);

    // send to flask ml service
    const mlResponse = await mlServiceClient.post("/api/ml/recommendations", {
      user_habits: habits,
    });

    const responseTime = Date.now() - startTime;
    const recommendations = mlResponse.data.recommendations;

    console.log(
      `Got ${recommendations.length} recommendations in ${responseTime}ms`,
    );

    // save to database
    for (let rec of recommendations) {
      await pool.query(
        `INSERT INTO ai_recommendations
         (user_id, recommendation_text, category, priority, estimated_carbon_impact, is_active)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          userId,
          rec.description || rec.title,
          rec.category,
          rec.priority,
          rec.impact_kg_co2_year || 0,
          true,
        ],
      );
    }

    // log the ml request
    await logMLRequest(
      pool,
      userId,
      "/api/ml/recommendations",
      { habits_count: habits.length },
      mlResponse.data,
      true,
      null,
      responseTime,
    );

    res.json({
      success: true,
      recommendations: recommendations,
      summary: mlResponse.data.summary,
      response_time_ms: responseTime,
    });
  } catch (error) {
    const responseTime = Date.now() - startTime;

    console.error("Recommendation error:", error.message);

    try {
      await logMLRequest(
        pool,
        userId,
        "/api/ml/recommendations",
        {},
        null,
        false,
        error.message,
        responseTime,
      );
    } catch (logErr) {
      console.error("Failed to log error:", logErr.message);
    }

    res.status(500).json({
      success: false,
      error:
        "ML service unavailable. Please ensure Flask server is running on port 5000.",
      details: error.message,
    });
  }
});

// uses the last 7 days of carbon data to predict the next 7 days
// needs at least 3 days of data or it returns an error
router.get("/carbon-trend/:userId", async (req, res) => {
  const { userId } = req.params;
  const pool = req.app.get("pool");
  const startTime = Date.now();

  try {
    console.log(`Predicting carbon trend for user ${userId}`);

    const recentCarbon = await getRecentCarbonScores(pool, userId, 7);

    if (recentCarbon.length < 3) {
      return res.status(400).json({
        success: false,
        error: "Not enough data. Need at least 3 days of habit data.",
      });
    }

    console.log(
      `Using ${recentCarbon.length} days of data: [${recentCarbon.join(", ")}]`,
    );

    // call ml service
    const mlResponse = await mlServiceClient.post("/api/ml/predict-trend", {
      recent_carbon: recentCarbon,
    });

    const responseTime = Date.now() - startTime;
    const prediction = mlResponse.data.prediction;

    console.log(
      `Trend: ${prediction.trend}, Change: ${prediction.change_percent}%`,
    );

    // save predictions to db
    const today = new Date();
    for (let i = 0; i < prediction.next_7_days.length; i++) {
      const predictionDate = new Date(today);
      predictionDate.setDate(today.getDate() + i + 1);

      await pool.query(
        `INSERT INTO carbon_predictions
         (user_id, prediction_date, predicted_carbon_kg, trend_direction, confidence_score)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, prediction_date)
         DO UPDATE SET
           predicted_carbon_kg = EXCLUDED.predicted_carbon_kg,
           trend_direction = EXCLUDED.trend_direction,
           confidence_score = EXCLUDED.confidence_score`,
        [
          userId,
          predictionDate.toISOString().split("T")[0],
          prediction.next_7_days[i],
          prediction.trend,
          95.0,
        ],
      );
    }

    // log ml request
    await logMLRequest(
      pool,
      userId,
      "/api/ml/predict-trend",
      { recent_carbon_count: recentCarbon.length },
      mlResponse.data,
      true,
      null,
      responseTime,
    );

    res.json({
      success: true,
      prediction: prediction,
      response_time_ms: responseTime,
    });
  } catch (error) {
    const responseTime = Date.now() - startTime;

    console.error("Trend prediction error:", error.message);

    try {
      await logMLRequest(
        pool,
        userId,
        "/api/ml/predict-trend",
        {},
        null,
        false,
        error.message,
        responseTime,
      );
    } catch (logErr) {}

    res.status(500).json({
      success: false,
      error: "ML service unavailable",
      details: error.message,
    });
  }
});

// classifies which habit category (transport/food/energy) is the users biggest emission source
router.post("/predict-carbon-source", async (req, res) => {
  const pool = req.app.get("pool");
  const startTime = Date.now();

  try {
    const userData = req.body;

    console.log(
      `Predicting carbon source for user ${userData.user_id || "unknown"}`,
    );

    // call ml service
    const mlResponse = await mlServiceClient.post(
      "/api/ml/predict-carbon-source",
      userData,
    );

    const responseTime = Date.now() - startTime;
    const prediction = mlResponse.data.prediction;

    console.log(
      `Top source: ${prediction.top_carbon_source} (${prediction.confidence}% confidence)`,
    );

    // save if we have user_id
    if (userData.user_id) {
      await logMLRequest(
        pool,
        userData.user_id,
        "/api/ml/predict-carbon-source",
        userData,
        mlResponse.data,
        true,
        null,
        responseTime,
      );

      await pool.query(
        `INSERT INTO carbon_source_predictions
         (user_id, prediction_date, predicted_source, confidence, transport_prob, food_prob, energy_prob)
         VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id, prediction_date)
         DO UPDATE SET
           predicted_source = EXCLUDED.predicted_source,
           confidence = EXCLUDED.confidence,
           transport_prob = EXCLUDED.transport_prob,
           food_prob = EXCLUDED.food_prob,
           energy_prob = EXCLUDED.energy_prob`,
        [
          userData.user_id,
          prediction.top_carbon_source,
          prediction.confidence,
          prediction.probabilities.transport || 0,
          prediction.probabilities.food || 0,
          prediction.probabilities.energy || 0,
        ],
      );
    }

    res.json({
      success: true,
      prediction: prediction,
      response_time_ms: responseTime,
    });
  } catch (error) {
    console.error("Carbon source prediction error:", error.message);
    res.status(500).json({
      success: false,
      error: "ML service unavailable",
      details: error.message,
    });
  }
});

// get saved recommendations from db
router.get("/recommendations/:userId/saved", async (req, res) => {
  const { userId } = req.params;
  const { status } = req.query; // 'active' or 'dismissed'
  const pool = req.app.get("pool");

  try {
    let query = `SELECT * FROM ai_recommendations WHERE user_id = $1`;
    const params = [userId];

    if (status === "active") {
      query += ` AND is_active = true`;
    } else if (status === "dismissed") {
      query += ` AND is_active = false`;
    }

    query += ` ORDER BY priority ASC, created_at DESC`;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      recommendations: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get saved recommendations error:", error.message);
    res.status(500).json({
      success: false,
      error: "Database error",
      details: error.message,
    });
  }
});

// update recommendation status (dismiss or reactivate)
router.patch("/recommendations/:recommendationId/status", async (req, res) => {
  const { recommendationId } = req.params;
  const { status } = req.body; // 'dismissed' or 'active'
  const pool = req.app.get("pool");

  try {
    let query;
    if (status === "dismissed") {
      query = `UPDATE ai_recommendations
               SET is_active = false, dismissed_at = CURRENT_TIMESTAMP
               WHERE recommendation_id = $1
               RETURNING *`;
    } else {
      query = `UPDATE ai_recommendations
               SET is_active = true, dismissed_at = NULL
               WHERE recommendation_id = $1
               RETURNING *`;
    }

    const result = await pool.query(query, [recommendationId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: "Recommendation not found",
      });
    }

    res.json({
      success: true,
      recommendation: result.rows[0],
    });
  } catch (error) {
    console.error("Update recommendation status error:", error.message);
    res.status(500).json({
      success: false,
      error: "Database error",
      details: error.message,
    });
  }
});

// check if ml service is running
router.get("/health", async (req, res) => {
  try {
    const healthResponse = await mlServiceClient.get("/health");
    res.json({
      success: true,
      ml_service: healthResponse.data,
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      error: "ML service is not available",
      details: error.message,
    });
  }
});

// get prediction stats for a user
router.get("/stats/:userId", async (req, res) => {
  const { userId } = req.params;
  const pool = req.app.get("pool");

  try {
    const trendStats = await pool.query(
      `SELECT
        COUNT(*) as total_predictions,
        AVG(predicted_carbon_kg) as avg_predicted,
        MIN(predicted_carbon_kg) as min_predicted,
        MAX(predicted_carbon_kg) as max_predicted
       FROM carbon_predictions
       WHERE user_id = $1`,
      [userId],
    );

    const sourceStats = await pool.query(
      `SELECT
        predicted_source,
        COUNT(*) as count,
        AVG(confidence) as avg_confidence
       FROM carbon_source_predictions
       WHERE user_id = $1
       GROUP BY predicted_source`,
      [userId],
    );

    const recommendationStats = await pool.query(
      `SELECT
        COUNT(*) as total_recommendations,
        SUM(CASE WHEN is_active THEN 1 ELSE 0 END) as active_count,
        SUM(CASE WHEN NOT is_active THEN 1 ELSE 0 END) as dismissed_count,
        SUM(estimated_carbon_impact) as total_potential_impact
       FROM ai_recommendations
       WHERE user_id = $1`,
      [userId],
    );

    res.json({
      success: true,
      stats: {
        carbon_trends: trendStats.rows[0] || null,
        carbon_sources: sourceStats.rows || [],
        recommendations: recommendationStats.rows[0] || null,
      },
    });
  } catch (error) {
    console.error("Get stats error:", error.message);
    res.status(500).json({
      success: false,
      error: "Database error",
      details: error.message,
    });
  }
});

module.exports = router;
