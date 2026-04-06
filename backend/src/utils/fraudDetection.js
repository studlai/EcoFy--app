// fraudDetection.js
// checks user activity for suspicious patterns that might indicate gaming the system
// two detection methods:
//   1. ML based: sends user data to Flask model for prediction
//   2. Rule based: fallback when ML is down, uses 7 hardcoded rules
// if something looks suspicious, it creates a fraud alert in the database
// critical severity auto suspends the account, high severity flags it

const pool = require("../config/database");
const axios = require("axios");

const ML_API_URL = process.env.ML_API_URL || "http://localhost:5000";

class FraudDetector {
  // tries ML first, falls back to rules if Flask is not running
  static async checkUserActivity(userId, activityData) {
    try {
      // Try ML based detection first
      try {
        const userActivity = await this.prepareUserActivityData(
          userId,
          activityData,
        );

        const mlResponse = await axios.post(
          `${ML_API_URL}/api/ml/detect-fraud`,
          {
            user_id: userId,
            user_activity: userActivity,
          },
          { timeout: 3000 },
        );

        const fraudDetection = mlResponse.data.fraud_detection;

        if (fraudDetection.is_suspicious) {
          await this.createFraudAlert(userId, fraudDetection, activityData);
        }

        return fraudDetection;
      } catch (mlError) {
        // ML service unavailable, fall back to rule based detection
        console.log("ML service unavailable, using rule-based fraud detection");
      }

      // Rule based fraud detection (works without ML engine)
      const ruleResult = await this.runRuleBasedChecks(userId, activityData);

      if (ruleResult.is_suspicious) {
        await this.createFraudAlert(
          userId,
          {
            ...ruleResult,
            features: {},
          },
          activityData,
        );
      }

      return ruleResult;
    } catch (error) {
      console.error("Fraud detection error:", error.message);
      return {
        is_suspicious: false,
        error: "Fraud detection error",
      };
    }
  }

  // rule based checks, each rule adds to the fraud score
  // if the total score >= 0.3 the activity is flagged as suspicious
  static async runRuleBasedChecks(userId, activityData) {
    const reasons = [];
    let fraudScore = 0;

    // Rule 1: Too many habits in a short time (5+ in 1 hour)
    const rapidHabitsResult = await pool.query(
      `SELECT COUNT(*) as count FROM habits
       WHERE user_id = $1 AND logged_at >= NOW() - INTERVAL '1 hour'`,
      [userId],
    );
    const habitsLastHour = parseInt(rapidHabitsResult.rows[0].count);
    if (habitsLastHour >= 5) {
      reasons.push(
        `Rapid habit logging: ${habitsLastHour} habits in the last hour`,
      );
      fraudScore += 0.3;
    }

    // Rule 2: Same habit type logged repeatedly in short time
    const duplicateHabitsResult = await pool.query(
      `SELECT habit_type, habit_action, COUNT(*) as count
       FROM habits
       WHERE user_id = $1 AND logged_at >= NOW() - INTERVAL '2 hours'
       GROUP BY habit_type, habit_action
       HAVING COUNT(*) >= 3`,
      [userId],
    );
    if (duplicateHabitsResult.rows.length > 0) {
      const dup = duplicateHabitsResult.rows[0];
      reasons.push(
        `Repeated ${dup.habit_type}/${dup.habit_action}: ${dup.count} times in 2 hours`,
      );
      fraudScore += 0.25;
    }

    // Rule 3: Abnormally high carbon impact in one day
    const dailyCarbonResult = await pool.query(
      `SELECT SUM(ABS(carbon_impact)) as total FROM habits
       WHERE user_id = $1 AND logged_at >= NOW() - INTERVAL '24 hours'`,
      [userId],
    );
    const dailyCarbon = parseFloat(dailyCarbonResult.rows[0].total || 0);
    if (dailyCarbon > 50) {
      reasons.push(
        `Unusually high daily carbon impact: ${dailyCarbon.toFixed(1)} kg in 24h`,
      );
      fraudScore += 0.3;
    }

    // Rule 4: Too many challenges completed in one day
    const challengeSpamResult = await pool.query(
      `SELECT COUNT(*) as count FROM user_challenges
       WHERE user_id = $1 AND completed_at >= NOW() - INTERVAL '24 hours'
       AND status = 'completed'`,
      [userId],
    );
    const challengesPerDay = parseInt(challengeSpamResult.rows[0].count);
    if (challengesPerDay >= 5) {
      reasons.push(
        `Rapid challenge completion: ${challengesPerDay} challenges in 24h`,
      );
      fraudScore += 0.35;
    }

    // Rule 5: Multiple accounts from same device
    const deviceResult = await pool.query(
      `SELECT COUNT(DISTINCT user_id) as count FROM users
       WHERE device_id = (SELECT device_id FROM users WHERE user_id = $1)
       AND device_id IS NOT NULL`,
      [userId],
    );
    const deviceAccounts = parseInt(deviceResult.rows[0].count);
    if (deviceAccounts > 1) {
      reasons.push(
        `Multiple accounts on same device: ${deviceAccounts} accounts detected`,
      );
      fraudScore += 0.4;
    }

    // Rule 6: Logging habits at unusual hours (2am - 5am local time)
    const nightHabitsResult = await pool.query(
      `SELECT COUNT(*) as count FROM habits
       WHERE user_id = $1
       AND logged_at >= NOW() - INTERVAL '24 hours'
       AND EXTRACT(HOUR FROM logged_at) BETWEEN 2 AND 4`,
      [userId],
    );
    const nightHabits = parseInt(nightHabitsResult.rows[0].count);
    if (nightHabits >= 3) {
      reasons.push(
        `Suspicious night activity: ${nightHabits} habits logged between 2-5 AM`,
      );
      fraudScore += 0.2;
    }

    // Rule 7: Impossible travel check
    if (
      activityData.habit_data?.start_lat &&
      activityData.habit_data?.start_lng
    ) {
      const travelCheck = await this.checkImpossibleTravel(
        userId,
        activityData.habit_data.start_lat,
        activityData.habit_data.start_lng,
      );
      if (travelCheck.impossible) {
        reasons.push(
          `Impossible travel: ${travelCheck.distance.toFixed(0)}km in ${travelCheck.timeDiffHours.toFixed(1)} hours`,
        );
        fraudScore += 0.5;
      }
    }

    const isSuspicious = fraudScore >= 0.3;
    const confidence = Math.min(fraudScore, 1.0);

    return {
      is_suspicious: isSuspicious,
      fraud_score: fraudScore,
      confidence: confidence,
      reasons: reasons,
    };
  }

  // gathers all the data the ML model needs: recent habits, GPS, verifications, device info
  static async prepareUserActivityData(userId, currentActivity) {
    const habitsResult = await pool.query(
      `SELECT habit_id, habit_type, habit_action, carbon_impact,
              start_lat, start_lng, logged_at, verified
       FROM habits
       WHERE user_id = $1
         AND logged_at >= NOW() - INTERVAL '24 hours'
       ORDER BY logged_at DESC`,
      [userId],
    );

    const recentHabits = habitsResult.rows;

    const challengesResult = await pool.query(
      `SELECT COUNT(*) as count
       FROM user_challenges
       WHERE user_id = $1
         AND completed_at >= NOW() - INTERVAL '7 days'
         AND status = 'completed'`,
      [userId],
    );

    const challengesCompleted = parseInt(challengesResult.rows[0].count);

    const timeSpanHours =
      recentHabits.length > 0
        ? (new Date() -
            new Date(recentHabits[recentHabits.length - 1].logged_at)) /
          (1000 * 60 * 60)
        : 24;

    const verificationResult = await pool.query(
      `SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE overall_status = 'rejected') as failed
       FROM verification_logs
       WHERE user_id = $1
         AND created_at >= NOW() - INTERVAL '7 days'`,
      [userId],
    );

    const totalVerifications = parseInt(verificationResult.rows[0].total) || 1;
    const failedVerifications =
      parseInt(verificationResult.rows[0].failed) || 0;

    const deviceResult = await pool.query(
      `SELECT COUNT(DISTINCT user_id) as count
       FROM users
       WHERE device_id = (SELECT device_id FROM users WHERE user_id = $1)
         AND device_id IS NOT NULL`,
      [userId],
    );

    const deviceIdMatches = parseInt(deviceResult.rows[0].count) || 1;

    const gpsLocations = recentHabits
      .filter((h) => h.start_lat && h.start_lng)
      .map((h) => ({
        lat: parseFloat(h.start_lat),
        lng: parseFloat(h.start_lng),
      }));

    const activityTimestamps = recentHabits.map((h) => h.logged_at);
    const carbonImpacts = recentHabits.map((h) => parseFloat(h.carbon_impact));

    const userActivity = {
      recent_habits: recentHabits.map((h) => h.habit_id),
      time_span_hours: timeSpanHours,
      challenges_completed: challengesCompleted,
      days_active: Math.min(7, Math.ceil(timeSpanHours / 24)),
      gps_locations: gpsLocations,
      gps_accuracies: new Array(gpsLocations.length).fill(50),
      total_photos: recentHabits.length,
      unique_photos: recentHabits.length,
      activity_timestamps: activityTimestamps,
      carbon_impacts: carbonImpacts,
      total_verifications: totalVerifications,
      failed_verifications: failedVerifications,
      device_id_matches: deviceIdMatches,
    };

    return userActivity;
  }

  // saves a fraud alert to the database and determines severity
  // also auto suspends (critical) or flags (high) the user account
  static async createFraudAlert(userId, fraudDetection, activityData) {
    try {
      let severity = "low";
      if (fraudDetection.confidence > 0.7) severity = "critical";
      else if (fraudDetection.confidence > 0.5) severity = "high";
      else if (fraudDetection.confidence > 0.3) severity = "medium";

      let alertType = "suspicious_activity";
      const reasons = fraudDetection.reasons || [];

      if (reasons.some((r) => r.toLowerCase().includes("multiple accounts"))) {
        alertType = "multiple_accounts";
      } else if (reasons.some((r) => r.toLowerCase().includes("travel"))) {
        alertType = "impossible_travel";
      } else if (reasons.some((r) => r.toLowerCase().includes("rapid"))) {
        alertType = "rapid_activity";
      } else if (reasons.some((r) => r.toLowerCase().includes("repeated"))) {
        alertType = "duplicate_activity";
      } else if (reasons.some((r) => r.toLowerCase().includes("night"))) {
        alertType = "suspicious_timing";
      } else if (reasons.some((r) => r.toLowerCase().includes("carbon"))) {
        alertType = "abnormal_carbon";
      }

      const description =
        reasons.length > 0
          ? reasons.join("; ")
          : "Suspicious activity pattern detected";

      // automatically take action on the account for severe fraud
      // critical = suspend immediately, high = flag for admin review
      if (severity === "critical") {
        await pool.query(
          "UPDATE users SET account_status = $1 WHERE user_id = $2",
          ["suspended", userId],
        );
      } else if (severity === "high") {
        await pool.query(
          "UPDATE users SET account_status = $1 WHERE user_id = $2",
          ["flagged", userId],
        );
      }

      const result = await pool.query(
        `INSERT INTO fraud_alerts
         (user_id, alert_type, severity, description, evidence_data)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING alert_id`,
        [
          userId,
          alertType,
          severity,
          description,
          JSON.stringify({
            reasons: reasons,
            fraud_score: fraudDetection.fraud_score,
            confidence: fraudDetection.confidence,
            features: fraudDetection.features || {},
            activity: activityData,
          }),
        ],
      );

      console.log(
        `  Fraud alert created: Alert ID ${result.rows[0].alert_id} for User ${userId} [${alertType}/${severity}]`,
      );

      return result.rows[0];
    } catch (error) {
      console.error("Error creating fraud alert:", error);
    }
  }

  /**
   * Simple alert creation (used by auth and verification controllers)
   */
  static async createAlert(userId, alertType, severity, description) {
    try {
      const result = await pool.query(
        `INSERT INTO fraud_alerts
         (user_id, alert_type, severity, description, evidence_data)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING alert_id`,
        [userId, alertType, severity, description, JSON.stringify({})],
      );

      console.log(
        `  Fraud alert created: Alert ID ${result.rows[0].alert_id} [${alertType}/${severity}]`,
      );

      return result.rows[0];
    } catch (error) {
      console.error("Error creating fraud alert:", error);
    }
  }

  /**
   * Check for duplicate device
   */
  static async checkDuplicateDevice(deviceId) {
    try {
      const result = await pool.query(
        "SELECT COUNT(DISTINCT user_id) as count FROM users WHERE device_id = $1",
        [deviceId],
      );
      return parseInt(result.rows[0].count) > 1;
    } catch (error) {
      console.error("Error checking duplicate device:", error);
      return false;
    }
  }

  // checks if a user logged an activity 100+ km away from their last one in under an hour
  // that would be physically impossible so its definitely suspicious
  static async checkImpossibleTravel(userId, newLat, newLng) {
    const lastActivity = await pool.query(
      `SELECT start_lat, start_lng, logged_at
       FROM habits
       WHERE user_id = $1 AND start_lat IS NOT NULL
       ORDER BY logged_at DESC
       LIMIT 1`,
      [userId],
    );

    if (lastActivity.rows.length === 0) return { impossible: false };

    const lastLat = lastActivity.rows[0].start_lat;
    const lastLng = lastActivity.rows[0].start_lng;
    const lastTime = new Date(lastActivity.rows[0].logged_at);
    const now = new Date();

    const distance = this.calculateDistance(lastLat, lastLng, newLat, newLng);
    const timeDiffHours = (now - lastTime) / (1000 * 60 * 60);

    if (distance > 100 && timeDiffHours < 1) {
      return {
        impossible: true,
        distance,
        timeDiffHours,
      };
    }

    return { impossible: false };
  }

  /**
   * Haversine formula
   * AI-assisted (Claude): Haversine distance calculation
   * Prompt: "How do I implement the Haversine formula in JS to get distance in km between two lat/lng points?"
   */
  static calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = this.deg2rad(lat2 - lat1);
    const dLon = this.deg2rad(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.deg2rad(lat1)) *
        Math.cos(this.deg2rad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  static deg2rad(deg) {
    return deg * (Math.PI / 180);
  }
}

module.exports = FraudDetector;
