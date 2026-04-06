// carbonCalculator.js
// calculates carbon footprint for each habit type (transport, food, energy, waste)
// uses lookup data from carbon_scores.json for emission factors
// also handles token rewards and daily carbon zone classification
//
// AI-assisted (Claude): helped refine the carbon savings formulas and UAE baseline values
// Prompt: "I have carbon_per_km and carbon_per_kg values in a JSON lookup. How should I
//          calculate savings vs UAE average for food (2.5 kg CO2 per 300g meal) and
//          cap the token rewards to prevent gaming?"

const carbonScores = require("../data/carbon_scores.json");

class CarbonCalculator {
  /**
   * Calculate carbon footprint for a habit
   * @param {Object} habit  { type, activity, distance_km, quantity_kg, duration_hours }
   * @returns {Object}  Carbon calculation result
   */
  static calculateCarbon(habit) {
    const { type, activity, distance_km, quantity_kg, duration_hours } = habit;

    // lookup the activity in our carbon scores data
    const activityData = carbonScores[type]?.[activity];

    if (!activityData) {
      return {
        success: false,
        message: `Unknown activity: ${type} - ${activity}`,
      };
    }

    let result = {
      success: true,
      type,
      activity,
      description: activityData.description,
      carbon_emitted: 0,
      carbon_saved: 0,
      unit: "kg CO2",
    };

    // each type has its own formula based on different input units
    if (type === "transport") {
      if (!distance_km) {
        return { success: false, message: "Distance required for transport" };
      }

      result.carbon_emitted = activityData.carbon_per_km * distance_km;
      result.carbon_saved = activityData.saved_vs_car * distance_km;
      result.distance_km = distance_km;
      result.comparison = `Saved ${result.carbon_saved.toFixed(2)} kg CO2 vs driving`;
    }

    // FOOD CALCULATION
    if (type === "food") {
      const weight = quantity_kg || 0.3; // Default 300g
      result.carbon_emitted = activityData.carbon_per_kg * weight;
      result.quantity_kg = weight;
      result.category = activityData.category;

      // Calculate savings vs UAE average mixed meal.
      // UAE average: ~2.5 kg CO2 per 300g meal equivalent (mixed diet).
      // Foods with MORE carbon than average (beef, lamb, cheese) save 0.
      // Foods with LESS carbon (veggies, fruits, chicken) show real savings.
      const UAE_AVG_KG_CO2_PER_300G = 2.5;
      const uaeAvgForWeight = UAE_AVG_KG_CO2_PER_300G * (weight / 0.3);
      result.carbon_saved = Math.max(
        0,
        uaeAvgForWeight - result.carbon_emitted,
      );
      result.comparison =
        result.carbon_saved > 0
          ? "Saved " +
            result.carbon_saved.toFixed(2) +
            " kg CO2 vs UAE average meal"
          : "Above UAE average meal, " +
            result.carbon_emitted.toFixed(2) +
            " kg CO2";
    }

    // ENERGY CALCULATION
    if (type === "energy") {
      if (activityData.carbon_saved_per_kwh) {
        const kwh = duration_hours || 1;
        result.carbon_saved = activityData.carbon_saved_per_kwh * kwh;
        result.carbon_emitted = 0;
      } else if (activityData.carbon_saved_per_hour) {
        const hours = duration_hours || 1;
        result.carbon_saved = activityData.carbon_saved_per_hour * hours;
        result.carbon_emitted = 0;
      } else if (activityData.carbon_saved_per_day) {
        result.carbon_saved = activityData.carbon_saved_per_day;
        result.carbon_emitted = 0;
      }
      result.comparison = `${result.carbon_saved.toFixed(2)} kg CO2 saved`;
    }

    // WASTE CALCULATION
    if (type === "waste") {
      const weight = quantity_kg || 1;
      result.carbon_saved = activityData.carbon_saved_per_kg * weight;
      result.carbon_emitted = 0;
      result.quantity_kg = weight;
      result.comparison = `${result.carbon_saved.toFixed(2)} kg CO2 saved`;
    }

    return result;
  }

  /**
   * Calculate tokens earned based on carbon saved
   * @param {Number} carbonSaved  Carbon saved in kg
   * @param {Number} verificationScore Verification score (0-1)
   * @returns {Number} tokens earned
   */
  static calculateTokens(carbonSaved, verificationScore = 0.5) {
    // Every logged habit earns at least 1 token.
    // Green habits earn bonus tokens based on CO2 saved (capped at 10
    // to prevent gaming the system with repeated solar/walk logs).
    // Bad habits (car, beef) earn exactly 1, logging them is still awareness.
    const greenBonus =
      carbonSaved > 0 ? Math.min(9, Math.floor(carbonSaved)) : 0;
    const baseTokens = 1 + greenBonus;
    const bonusMultiplier = verificationScore >= 0.8 ? 1.2 : 1.0;
    return Math.floor(baseTokens * bonusMultiplier);
  }

  /**
   * Determine carbon zone (red/yellow/green) for daily total
   * @param {Number} dailyCarbonKg  Total carbon for the day
   * @returns {Object}  Zone info
   */
  static getCarbonZone(dailyCarbonKg) {
    // UAE average: ~20 kg CO2 per person per day
    // Goal: < 10 kg (green), 10-15 kg (yellow), > 15 kg (red)

    // UAE average: ~20 kg CO2 emitted per person per day.
    // Green = well below average (<10 kg)
    // Yellow = around average (10-20 kg)
    // Red = above average (>20 kg)
    if (dailyCarbonKg < 10) {
      return {
        zone: "green",
        status: "Excellent!",
        message: "Well below UAE average",
      };
    } else if (dailyCarbonKg < 20) {
      return {
        zone: "yellow",
        status: "Good",
        message: "Around UAE average. Keep improving",
      };
    } else {
      return {
        zone: "red",
        status: "Needs Improvement",
        message: "Above UAE average",
      };
    }
  }

  /**
   * Get all available activities for a type
   * @param {String} type Habit type
   * @returns {Object} Activities object
   */
  static getActivitiesByType(type) {
    return carbonScores[type] || {};
  }
}

module.exports = CarbonCalculator;
