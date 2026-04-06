// CarbonFutureScreen.js
// 12 month carbon forecast screen powered by the ml predict year endpoint
// shows animated bar chart with monthly predictions and confidence level based on days logged
// calls the flask ml service directly with the users id to get the forecast
// needs at least 7 days of logged habits to work, shows a message if not enough data

import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Animated,
} from "react-native";
import storage from "../utils/storage";
import { scale as rs, SCREEN_WIDTH } from "../utils/responsive";
import { ML_BASE_URL as ML_URL } from "../config/api";

// color coding for the forecast bars based on monthly co2 kg
const getBarColor = (kg) => {
  if (kg < 250) return "#22C55E";
  if (kg < 350) return "#F59E0B";
  if (kg < 450) return "#F97316";
  return "#EF4444";
};

// Confidence level based on days of data
const getConfidence = (days) => {
  if (days >= 60) return { level: "High", color: "#22C55E", bg: "#F0FFF4" };
  if (days >= 30) return { level: "Medium", color: "#F59E0B", bg: "#FFFBEB" };
  if (days >= 14) return { level: "Low", color: "#F97316", bg: "#FFF7ED" };
  return { level: "Very Low", color: "#EF4444", bg: "#FEF2F2" };
};

const getConfidenceNote = (days) => {
  if (days >= 60) return "Your forecast is based on a solid amount of data.";
  if (days >= 30) return "More logged days will improve accuracy.";
  if (days >= 14)
    return "This is an early estimate. Keep logging daily for better predictions.";
  return "This is a rough estimate based on very limited data. Log more days!";
};

// year-ahead forecast screen - calls ML predict-year endpoint
const CarbonFutureScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [insufficientData, setInsufficientData] = useState(false);
  const [daysLogged, setDaysLogged] = useState(0);
  const [selectedBar, setSelectedBar] = useState(null);

  const barAnimations = useRef(
    Array.from({ length: 12 }, () => new Animated.Value(0)),
  ).current;

  useEffect(() => {
    fetchForecast();
  }, []);

  const fetchForecast = async () => {
    try {
      setLoading(true);
      setError(null);
      setInsufficientData(false);

      const storedUser = await storage.getUserData("user");
      const userId =
        storedUser?.id ||
        storedUser?._id ||
        storedUser?.user_id ||
        storedUser?.userId;

      if (!userId) {
        setError("Please log in to see your forecast");
        setLoading(false);
        return;
      }

      const response = await fetch(`${ML_URL}/api/ml/predict-year`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: String(userId) }),
      });

      const data = await response.json();

      if (data.success) {
        setForecast(data);
        animateBars();
      } else if (data.error && data.error.includes("at least 7 days")) {
        setInsufficientData(true);
        setDaysLogged(data.days_logged || 0);
      } else {
        setError(data.error || "Failed to load forecast");
      }
    } catch (err) {
      console.error("Forecast error:", err);
      setError("Unable to connect to prediction service. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // stagger the bar animations so they appear one by one
  const animateBars = () => {
    const animations = barAnimations.map((anim, index) =>
      Animated.timing(anim, {
        toValue: 1,
        duration: 400,
        delay: index * 80,
        useNativeDriver: false,
      }),
    );
    Animated.stagger(80, animations).start();
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={styles.loadingText}>Analysing your habits...</Text>
        <Text style={styles.loadingSubtext}>
          Building your personalised forecast
        </Text>
      </View>
    );
  }

  if (insufficientData) {
    return (
      <View style={styles.centerContainer}>
        <View style={styles.lockIcon}>
          <Text style={{ fontSize: rs(40) }}>🔮</Text>
        </View>
        <Text style={styles.lockTitle}>Forecast Not Ready Yet</Text>
        <Text style={styles.lockMessage}>
          We need at least 7 days of logged habits to predict your carbon
          footprint for the year ahead.
        </Text>
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min((daysLogged / 7) * 100, 100)}%` },
              ]}
            />
          </View>
          <Text style={styles.progressText}>{daysLogged} of 7 days logged</Text>
        </View>
        <TouchableOpacity
          style={styles.greenButton}
          onPress={() => navigation.navigate("Dashboard")}
        >
          <Text style={styles.greenButtonText}>Log Today's Habits</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={{ fontSize: rs(40), marginBottom: rs(12) }}>☁️</Text>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.greenButton} onPress={fetchForecast}>
          <Text style={styles.greenButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const predictions = forecast.predictions;
  const maxKg = Math.max(...predictions.map((p) => p.predicted_kg));
  const daysUsed = forecast.days_of_data_used || 0;
  const confidence = getConfidence(daysUsed);

  // if all months are within 15% of each other, best/worst labels arent useful
  const minKg = Math.min(...predictions.map((p) => p.predicted_kg));
  const spread = maxKg > 0 ? ((maxKg - minKg) / maxKg) * 100 : 0;
  const meaningfulSpread = spread > 15;

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <Text style={{ fontSize: rs(22) }}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Year Ahead</Text>
          <Text style={styles.subtitle}>
            Predicted monthly carbon footprint
          </Text>
        </View>
      </View>

      {/* Confidence Badge */}
      <View
        style={[styles.confidenceBadge, { backgroundColor: confidence.bg }]}
      >
        <View style={styles.confidenceRow}>
          <View
            style={[
              styles.confidenceDot,
              { backgroundColor: confidence.color },
            ]}
          />
          <Text style={[styles.confidenceLabel, { color: confidence.color }]}>
            {confidence.level} confidence
          </Text>
          <Text style={styles.confidenceDays}>
            {daysUsed} day{daysUsed !== 1 ? "s" : ""} of data
          </Text>
        </View>
        <Text style={styles.confidenceNote}>{getConfidenceNote(daysUsed)}</Text>
      </View>

      {/* Annual Summary */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Estimated Annual Footprint</Text>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryValue}>
            {(forecast.annual_total_kg / 1000).toFixed(1)}
          </Text>
          <Text style={styles.summaryUnit}>tonnes CO₂</Text>
        </View>
        <Text style={styles.summaryAvg}>
          ≈ {forecast.avg_monthly_kg.toFixed(0)} kg per month on average
        </Text>
      </View>

      {/* Best & Worst Month, only show if spread is meaningful */}
      {meaningfulSpread ? (
        <View style={styles.row}>
          <View style={[styles.monthCard, { backgroundColor: "#F0FFF4" }]}>
            <Text style={styles.monthCardIcon}>🌿</Text>
            <Text style={styles.monthCardLabel}>Lowest Month</Text>
            <Text style={styles.monthCardMonth}>
              {forecast.best_month.month}
            </Text>
            <Text style={styles.monthCardKg}>
              {forecast.best_month.predicted_kg.toFixed(0)} kg
            </Text>
          </View>
          <View style={[styles.monthCard, { backgroundColor: "#FEF2F2" }]}>
            <Text style={styles.monthCardIcon}>🔥</Text>
            <Text style={styles.monthCardLabel}>Highest Month</Text>
            <Text style={styles.monthCardMonth}>
              {forecast.worst_month.month}
            </Text>
            <Text style={styles.monthCardKg}>
              {forecast.worst_month.predicted_kg.toFixed(0)} kg
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.flatNote}>
          <Text style={styles.flatNoteText}>
            Your predicted emissions are fairly consistent across the year (
            {minKg.toFixed(0)}–{maxKg.toFixed(0)} kg/month).
          </Text>
        </View>
      )}

      {/* Bar Chart */}
      <View style={styles.chartBox}>
        <Text style={styles.chartTitle}>Predicted Emissions</Text>
        <Text style={styles.chartSubtitle}>
          How much CO₂ you're expected to emit each month. Tap a bar for
          details.
        </Text>

        {/* Legend */}
        <View style={styles.legendRow}>
          {[
            { color: "#22C55E", label: "Low" },
            { color: "#F59E0B", label: "Moderate" },
            { color: "#F97316", label: "High" },
            { color: "#EF4444", label: "Very High" },
          ].map((item, i) => (
            <View key={i} style={styles.legendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: item.color }]}
              />
              <Text style={styles.legendText}>{item.label}</Text>
            </View>
          ))}
        </View>

        {/* Selected bar detail */}
        {selectedBar !== null && (
          <View style={styles.selectedDetail}>
            <Text style={styles.selectedMonth}>
              {predictions[selectedBar].month}
            </Text>
            <Text style={styles.selectedKg}>
              {predictions[selectedBar].predicted_kg.toFixed(0)} kg CO₂
            </Text>
          </View>
        )}

        {/* Bars */}
        <View style={styles.barsContainer}>
          {predictions.map((pred, index) => {
            const barHeight = (pred.predicted_kg / maxKg) * 160;
            const isSelected = selectedBar === index;
            return (
              <TouchableOpacity
                key={index}
                style={styles.barWrapper}
                activeOpacity={0.7}
                onPress={() => setSelectedBar(isSelected ? null : index)}
              >
                {isSelected && (
                  <Text style={styles.barValue}>
                    {pred.predicted_kg.toFixed(0)}
                  </Text>
                )}
                <Animated.View
                  style={[
                    styles.bar,
                    {
                      height: barAnimations[index].interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, barHeight],
                      }),
                      backgroundColor: getBarColor(pred.predicted_kg),
                      opacity: selectedBar === null || isSelected ? 1 : 0.4,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.barMonth,
                    isSelected && { fontWeight: "800", color: "#1B1B1B" },
                  ]}
                >
                  {pred.month.split(" ")[0]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Tips Section */}
      <View style={styles.tipsBox}>
        <Text style={styles.tipsTitle}>What Can You Do?</Text>

        {meaningfulSpread && forecast.worst_month.predicted_kg > 350 && (
          <View style={styles.tipItem}>
            <Text style={styles.tipBullet}>•</Text>
            <Text style={styles.tipText}>
              <Text style={{ fontWeight: "700" }}>
                {forecast.worst_month.month}
              </Text>{" "}
              is predicted to be your highest month. UAE summers drive up energy
              use, setting AC to 24°C can cut cooling emissions by ~20%.
            </Text>
          </View>
        )}

        <View style={styles.tipItem}>
          <Text style={styles.tipBullet}>•</Text>
          <Text style={styles.tipText}>
            If you implement your top recommendation, your annual total drops by
            ~
            <Text style={{ fontWeight: "700", color: "#2E7D32" }}>
              {(forecast.annual_total_kg * 0.12).toFixed(0)} kg
            </Text>{" "}
            (~12%).
          </Text>
        </View>

        <View style={styles.tipItem}>
          <Text style={styles.tipBullet}>•</Text>
          <Text style={styles.tipText}>
            Log your habits daily to improve forecast accuracy and track your
            real progress.
          </Text>
        </View>
      </View>

      {/* How This Works */}
      <View style={styles.howBox}>
        <Text style={styles.howTitle}>How does this work?</Text>
        <Text style={styles.howText}>
          Our ML model analyses your logged habits: transport, food, and energy
          usage, to predict your monthly carbon footprint for the next 12
          months. The more days you log, the more accurate the forecast becomes.
        </Text>
      </View>

      <View style={{ height: rs(40) }} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F8FA" },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F7F8FA",
    paddingHorizontal: rs(32),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: rs(60),
    paddingHorizontal: rs(20),
    paddingBottom: rs(16),
    backgroundColor: "#fff",
  },
  backBtn: { padding: rs(4), marginRight: rs(12) },
  title: { fontSize: rs(22), fontWeight: "800", color: "#1B5E20" },
  subtitle: { fontSize: rs(13), color: "#9E9E9E", marginTop: rs(2) },

  loadingText: {
    fontSize: rs(16),
    fontWeight: "700",
    color: "#1B5E20",
    marginTop: rs(20),
  },
  loadingSubtext: { fontSize: rs(13), color: "#9E9E9E", marginTop: rs(6) },

  lockIcon: {
    width: rs(80),
    height: rs(80),
    borderRadius: rs(40),
    backgroundColor: "#F3F4F6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: rs(20),
  },
  lockTitle: {
    fontSize: rs(20),
    fontWeight: "800",
    color: "#1B1B1B",
    marginBottom: rs(8),
  },
  lockMessage: {
    fontSize: rs(14),
    color: "#9E9E9E",
    textAlign: "center",
    lineHeight: rs(20),
    marginBottom: rs(24),
  },
  progressContainer: { width: "100%", marginBottom: rs(24) },
  progressBar: {
    height: rs(8),
    backgroundColor: "#E5E7EB",
    borderRadius: rs(4),
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#2E7D32",
    borderRadius: rs(4),
  },
  progressText: {
    fontSize: rs(13),
    color: "#9E9E9E",
    textAlign: "center",
    marginTop: rs(8),
  },

  greenButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1B5E20",
    paddingHorizontal: rs(24),
    paddingVertical: rs(12),
    borderRadius: rs(14),
    gap: rs(8),
  },
  greenButtonText: { color: "#fff", fontSize: rs(15), fontWeight: "700" },
  errorText: {
    fontSize: rs(14),
    color: "#9E9E9E",
    textAlign: "center",
    marginBottom: rs(20),
  },

  // Confidence badge
  confidenceBadge: {
    marginHorizontal: rs(16),
    marginTop: rs(12),
    borderRadius: rs(14),
    padding: rs(12),
  },
  confidenceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(6),
    marginBottom: rs(4),
  },
  confidenceDot: {
    width: rs(8),
    height: rs(8),
    borderRadius: rs(4),
  },
  confidenceLabel: {
    fontSize: rs(13),
    fontWeight: "700",
  },
  confidenceDays: {
    fontSize: rs(12),
    color: "#9E9E9E",
    marginLeft: "auto",
  },
  confidenceNote: {
    fontSize: rs(12),
    color: "#6B7280",
    lineHeight: rs(17),
  },

  // Annual summary
  summaryCard: {
    backgroundColor: "#fff",
    marginHorizontal: rs(16),
    marginTop: rs(12),
    borderRadius: rs(18),
    padding: rs(20),
    alignItems: "center",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  summaryLabel: {
    fontSize: rs(13),
    color: "#9E9E9E",
    fontWeight: "600",
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: rs(6),
    marginTop: rs(6),
  },
  summaryValue: {
    fontSize: rs(36),
    fontWeight: "900",
    color: "#1B5E20",
  },
  summaryUnit: {
    fontSize: rs(14),
    color: "#9E9E9E",
    fontWeight: "600",
  },
  summaryAvg: {
    fontSize: rs(12),
    color: "#9E9E9E",
    marginTop: rs(4),
  },

  // Best/Worst month cards
  row: {
    flexDirection: "row",
    paddingHorizontal: rs(16),
    gap: rs(12),
    marginTop: rs(12),
  },
  monthCard: {
    flex: 1,
    borderRadius: rs(16),
    padding: rs(14),
    alignItems: "center",
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  monthCardIcon: { fontSize: rs(20) },
  monthCardLabel: {
    fontSize: rs(11),
    color: "#9E9E9E",
    fontWeight: "600",
    marginTop: rs(4),
  },
  monthCardMonth: {
    fontSize: rs(16),
    fontWeight: "800",
    color: "#1B1B1B",
    marginTop: rs(2),
  },
  monthCardKg: { fontSize: rs(12), color: "#6B7280", marginTop: rs(2) },

  // Flat note when spread is low
  flatNote: {
    marginHorizontal: rs(16),
    marginTop: rs(12),
    backgroundColor: "#EFF6FF",
    borderRadius: rs(14),
    padding: rs(14),
  },
  flatNoteText: {
    fontSize: rs(13),
    color: "#1E40AF",
    lineHeight: rs(19),
    textAlign: "center",
  },

  // Chart
  chartBox: {
    backgroundColor: "#fff",
    marginHorizontal: rs(16),
    marginTop: rs(16),
    borderRadius: rs(20),
    padding: rs(16),
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  chartTitle: {
    fontSize: rs(16),
    fontWeight: "800",
    color: "#1B1B1B",
  },
  chartSubtitle: {
    fontSize: rs(12),
    color: "#9E9E9E",
    marginBottom: rs(10),
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: rs(12),
    marginBottom: rs(12),
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: rs(4) },
  legendDot: { width: rs(10), height: rs(10), borderRadius: rs(5) },
  legendText: { fontSize: rs(11), color: "#9E9E9E" },

  selectedDetail: {
    backgroundColor: "#F7F8FA",
    borderRadius: rs(10),
    padding: rs(10),
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: rs(8),
  },
  selectedMonth: { fontSize: rs(14), fontWeight: "700", color: "#1B1B1B" },
  selectedKg: { fontSize: rs(14), fontWeight: "700", color: "#2E7D32" },

  barsContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: rs(220),
    paddingTop: rs(20),
  },
  barWrapper: { alignItems: "center", flex: 1 },
  barValue: {
    fontSize: rs(9),
    color: "#1B1B1B",
    marginBottom: rs(4),
    fontWeight: "800",
  },
  bar: { width: rs(20), borderRadius: rs(4), minHeight: rs(4) },
  barMonth: {
    fontSize: rs(10),
    color: "#9E9E9E",
    marginTop: rs(6),
    fontWeight: "600",
  },

  // Tips
  tipsBox: {
    backgroundColor: "#F0FFF4",
    marginHorizontal: rs(16),
    marginTop: rs(16),
    borderRadius: rs(18),
    padding: rs(16),
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  tipsTitle: {
    fontSize: rs(15),
    fontWeight: "800",
    color: "#1B5E20",
    marginBottom: rs(12),
  },
  tipItem: {
    flexDirection: "row",
    gap: rs(8),
    marginBottom: rs(10),
  },
  tipBullet: {
    fontSize: rs(14),
    color: "#2E7D32",
    fontWeight: "700",
    marginTop: rs(1),
  },
  tipText: {
    fontSize: rs(13),
    color: "#374151",
    lineHeight: rs(19),
    flex: 1,
  },

  // How it works
  howBox: {
    marginHorizontal: rs(16),
    marginTop: rs(16),
    backgroundColor: "#F7F8FA",
    borderRadius: rs(14),
    padding: rs(14),
  },
  howTitle: {
    fontSize: rs(13),
    fontWeight: "700",
    color: "#6B7280",
    marginBottom: rs(6),
  },
  howText: {
    fontSize: rs(12),
    color: "#9CA3AF",
    lineHeight: rs(18),
  },
});

export default CarbonFutureScreen;
