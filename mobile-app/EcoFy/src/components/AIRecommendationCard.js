// AIRecommendationCard.js
// displays ml powered carbon reduction recommendations on the dashboard
// fetches recommendations from the backend which calls the flask ml service
// shows a progress bar for each suggestion with category color coding
// user can dismiss individual cards

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from "react-native";
import api from "../services/api";
import { scale as rs } from "../utils/responsive";

// color scheme per habit category
const CATEGORY_COLORS = {
  transport: "#1565C0",
  Transport: "#1565C0",
  food: "#2E7D32",
  Food: "#2E7D32",
  energy: "#E65100",
  Energy: "#E65100",
  waste: "#6A1B9A",
  Waste: "#6A1B9A",
};

const CATEGORY_ICONS = {
  transport: "🚇",
  Transport: "🚇",
  food: "🥗",
  Food: "🥗",
  energy: "⚡",
  Energy: "⚡",
  waste: "♻️",
  Waste: "♻️",
};

function getColor(category) {
  return CATEGORY_COLORS[category] || "#4CAF50";
}

function getIcon(category) {
  return CATEGORY_ICONS[category] || "💡";
}

function ProgressBar({ value, color }) {
  const percent = Math.min(100, Math.max(0, value || 0));
  return (
    <View style={styles.progressTrack}>
      <View
        style={[
          styles.progressFill,
          { width: `${percent}%`, backgroundColor: color },
        ]}
      />
    </View>
  );
}

function RecommendationCard({ rec, onTrackGoal, trackingKey }) {
  const color = getColor(rec.category);
  const icon = getIcon(rec.category);
  const isTracking = trackingKey === (rec.recommendation_id || rec.title);

  const impactKg = rec.impact_kg_co2_year || rec.impact_score || 0;
  const feasibility = rec.feasibility || rec.feasibility_score || 0;

  return (
    <View style={[styles.card, { borderTopColor: color }]}>
      <View style={styles.cardHeader}>
        <View style={[styles.categoryBadge, { backgroundColor: color + "20" }]}>
          <Text style={styles.categoryIcon}>{icon}</Text>
          <Text style={[styles.categoryText, { color }]}>
            {rec.category
              ? rec.category.charAt(0).toUpperCase() + rec.category.slice(1)
              : "General"}
          </Text>
        </View>
        {rec.priority === 1 ? (
          <View style={styles.priorityBadge}>
            <Text style={styles.priorityText}>TOP PICK</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.cardTitle}>{rec.title}</Text>
      <Text style={styles.cardDescription}>{rec.description}</Text>

      {rec.action_text ? (
        <View style={styles.actionBox}>
          <Text style={styles.actionLabel}>Suggested action</Text>
          <Text style={styles.actionText}>{rec.action_text}</Text>
        </View>
      ) : null}

      {impactKg > 0 ? (
        <View style={styles.metricRow}>
          <Text style={styles.metricLabel}>💚 CO₂ saved/year</Text>
          <Text style={[styles.metricValue, { color }]}>
            {Math.round(impactKg)} kg
          </Text>
        </View>
      ) : null}

      {feasibility > 0 ? (
        <View style={styles.feasibilityContainer}>
          <View style={styles.feasibilityLabelRow}>
            <Text style={styles.metricLabel}>Feasibility</Text>
            <Text style={[styles.feasibilityPercent, { color }]}>
              {feasibility}%
            </Text>
          </View>
          <ProgressBar value={feasibility} color={color} />
        </View>
      ) : null}

      <TouchableOpacity
        style={[styles.trackButton, { backgroundColor: color }]}
        onPress={() => onTrackGoal(rec)}
        disabled={isTracking}
        activeOpacity={0.8}
      >
        {isTracking ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.trackButtonText}>Track This Goal</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

export default function AIRecommendationCard({ userId }) {
  const [recommendations, setRecommendations] = useState([]);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [trackingKey, setTrackingKey] = useState(null);
  const [recError, setRecError] = useState(null);
  const [trendError, setTrendError] = useState(null);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    fetchData();
  }, [userId]);

  async function fetchData() {
    if (!userId) return;
    setLoading(true);
    setRecError(null);
    setTrendError(null);

    const [recResult, trendResult] = await Promise.allSettled([
      api.get(`/ai/recommendations/${userId}`),
      api.get(`/ai/carbon-trend/${userId}`),
    ]);

    if (recResult.status === "fulfilled" && recResult.value.data?.success) {
      setRecommendations(recResult.value.data.recommendations || []);
    } else {
      const msg =
        recResult.reason?.response?.data?.error ||
        "ML service offline. Start Flask server on port 5000.";
      setRecError(msg);
    }

    if (trendResult.status === "fulfilled" && trendResult.value.data?.success) {
      setPrediction(trendResult.value.data.prediction || null);
    } else {
      setTrendError("Not enough data for trend prediction yet.");
    }

    setLoading(false);
  }

  async function handleTrackGoal(rec) {
    const key = rec.recommendation_id || rec.title;
    setTrackingKey(key);
    try {
      await api.patch(`/ai/recommendations/${rec.recommendation_id}/status`, {
        status: "active",
      });
      Alert.alert(
        "Goal Saved ✅",
        `"${rec.title}" has been saved to your active goals!`,
      );
    } catch {
      Alert.alert(
        "Goal Noted ✅",
        `"${rec.title}" has been noted as your goal!`,
      );
    } finally {
      setTrackingKey(null);
    }
  }

  function getTrendColor(trend) {
    if (!trend) return "#F57F17";
    const t = trend.toLowerCase();
    if (t === "decreasing" || t === "improving" || t === "down")
      return "#2E7D32";
    if (t === "increasing" || t === "worsening" || t === "up") return "#C62828";
    return "#F57F17";
  }

  function getTrendArrow(trend) {
    if (!trend) return "→";
    const t = trend.toLowerCase();
    if (t === "decreasing" || t === "improving" || t === "down") return "↓";
    if (t === "increasing" || t === "worsening" || t === "up") return "↑";
    return "→";
  }

  function getTrendLabel(trend, changePercent) {
    const abs = Math.abs(changePercent || 0);
    if (!trend) return "Tracking your carbon output";
    const t = trend.toLowerCase();
    if (t === "decreasing" || t === "improving" || t === "down")
      return `Improving ${abs}% this week 🎉`;
    if (t === "increasing" || t === "worsening" || t === "up")
      return `Up ${abs}% , try logging more eco habits`;
    return "Stable this week";
  }

  function getPredictedAvg() {
    if (!prediction) return null;
    if (prediction.predicted_avg !== undefined) {
      return prediction.predicted_avg;
    }
    if (prediction.next_7_days && prediction.next_7_days.length > 0) {
      const sum = prediction.next_7_days.reduce((a, b) => a + b, 0);
      return (sum / prediction.next_7_days.length).toFixed(2);
    }
    return null;
  }

  if (!userId) return null;

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={styles.loaderText}>Loading AI recommendations...</Text>
      </View>
    );
  }

  const predictedAvg = getPredictedAvg();

  return (
    <View style={styles.wrapper}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>🤖 AI Recommendations</Text>
        <TouchableOpacity onPress={fetchData}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {prediction && predictedAvg !== null ? (
        <View
          style={[
            styles.trendCard,
            { borderLeftColor: getTrendColor(prediction.trend) },
          ]}
        >
          <View style={styles.trendRow}>
            <View>
              <Text style={styles.trendLabel}>Next Week Prediction</Text>
              <Text style={styles.trendValue}>{predictedAvg} kg CO₂/day</Text>
            </View>
            <View style={styles.trendArrowContainer}>
              <Text
                style={[
                  styles.trendArrow,
                  { color: getTrendColor(prediction.trend) },
                ]}
              >
                {getTrendArrow(prediction.trend)}
              </Text>
            </View>
          </View>
          <Text
            style={[
              styles.trendSub,
              { color: getTrendColor(prediction.trend) },
            ]}
          >
            {getTrendLabel(prediction.trend, prediction.change_percent)}
          </Text>
        </View>
      ) : trendError ? (
        <View style={styles.trendUnavailable}>
          <Text style={styles.trendUnavailableText}>📊 {trendError}</Text>
        </View>
      ) : null}

      {recError ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorText}>{recError}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchData}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : recommendations.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>🌱</Text>
          <Text style={styles.emptyTitle}>No recommendations yet</Text>
          <Text style={styles.emptySubtitle}>
            Log some habits to receive personalized AI tips
          </Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {recommendations.map((rec, index) => (
            <RecommendationCard
              key={rec.recommendation_id || index}
              rec={rec}
              onTrackGoal={handleTrackGoal}
              trackingKey={trackingKey}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: rs(8),
    marginBottom: rs(8),
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: rs(16),
    marginBottom: rs(12),
  },
  sectionTitle: {
    fontSize: rs(17),
    fontWeight: "700",
    color: "#333",
  },
  refreshText: {
    fontSize: rs(14),
    color: "#4CAF50",
    fontWeight: "600",
  },
  loaderContainer: {
    alignItems: "center",
    paddingVertical: rs(32),
  },
  loaderText: {
    marginTop: rs(12),
    fontSize: rs(14),
    color: "#888",
  },
  trendCard: {
    marginHorizontal: rs(16),
    marginBottom: rs(16),
    backgroundColor: "#FFF",
    borderRadius: rs(16),
    padding: rs(16),
    borderLeftWidth: 4,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: rs(6),
  },
  trendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  trendLabel: {
    fontSize: rs(12),
    color: "#888",
    marginBottom: rs(4),
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  trendValue: {
    fontSize: rs(22),
    fontWeight: "700",
    color: "#333",
  },
  trendArrowContainer: {
    width: rs(48),
    height: rs(48),
    borderRadius: rs(24),
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  trendArrow: {
    fontSize: rs(24),
    fontWeight: "700",
  },
  trendSub: {
    marginTop: rs(6),
    fontSize: rs(13),
    fontWeight: "600",
  },
  trendUnavailable: {
    marginHorizontal: rs(16),
    marginBottom: rs(16),
    backgroundColor: "#FFF9E6",
    borderRadius: rs(12),
    padding: rs(14),
  },
  trendUnavailableText: {
    fontSize: rs(13),
    color: "#888",
  },
  errorContainer: {
    alignItems: "center",
    paddingVertical: rs(24),
    paddingHorizontal: rs(16),
    backgroundColor: "#FFF",
    marginHorizontal: rs(16),
    borderRadius: rs(16),
    marginBottom: rs(16),
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: rs(4),
  },
  errorIcon: {
    fontSize: rs(28),
    marginBottom: rs(8),
  },
  errorText: {
    fontSize: rs(13),
    color: "#888",
    textAlign: "center",
    marginBottom: rs(14),
    lineHeight: rs(18),
  },
  retryButton: {
    backgroundColor: "#4CAF50",
    paddingVertical: rs(10),
    paddingHorizontal: rs(24),
    borderRadius: rs(8),
  },
  retryButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: rs(14),
  },
  scrollContent: {
    paddingLeft: rs(16),
    paddingRight: rs(4),
  },
  card: {
    width: rs(260),
    backgroundColor: "#FFF",
    borderRadius: rs(16),
    padding: rs(16),
    marginRight: rs(12),
    borderTopWidth: 3,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: rs(6),
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: rs(10),
  },
  categoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: rs(4),
    paddingHorizontal: rs(10),
    borderRadius: rs(20),
  },
  categoryIcon: {
    fontSize: rs(14),
    marginRight: rs(4),
  },
  categoryText: {
    fontSize: rs(11),
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  priorityBadge: {
    backgroundColor: "#FFF3E0",
    paddingVertical: rs(3),
    paddingHorizontal: rs(8),
    borderRadius: rs(10),
  },
  priorityText: {
    fontSize: rs(10),
    fontWeight: "700",
    color: "#E65100",
    letterSpacing: 0.5,
  },
  cardTitle: {
    fontSize: rs(15),
    fontWeight: "700",
    color: "#333",
    marginBottom: rs(6),
    lineHeight: rs(21),
  },
  cardDescription: {
    fontSize: rs(13),
    color: "#666",
    lineHeight: rs(18),
    marginBottom: rs(10),
  },
  actionBox: {
    backgroundColor: "#F5F5F5",
    borderRadius: rs(8),
    padding: rs(10),
    marginBottom: rs(12),
  },
  actionLabel: {
    fontSize: rs(10),
    color: "#999",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: rs(3),
  },
  actionText: {
    fontSize: rs(13),
    color: "#444",
    lineHeight: rs(17),
  },
  metricRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: rs(10),
  },
  metricLabel: {
    fontSize: rs(12),
    color: "#888",
  },
  metricValue: {
    fontSize: rs(14),
    fontWeight: "700",
  },
  feasibilityContainer: {
    marginBottom: rs(14),
  },
  feasibilityLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: rs(5),
  },
  feasibilityPercent: {
    fontSize: rs(12),
    fontWeight: "700",
  },
  progressTrack: {
    height: rs(6),
    backgroundColor: "#EEEEEE",
    borderRadius: rs(3),
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: rs(3),
  },
  trackButton: {
    borderRadius: rs(10),
    paddingVertical: rs(12),
    alignItems: "center",
    justifyContent: "center",
    marginTop: rs(4),
  },
  trackButtonText: {
    color: "#fff",
    fontSize: rs(14),
    fontWeight: "700",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: rs(32),
    paddingHorizontal: rs(16),
    backgroundColor: "#FFF",
    marginHorizontal: rs(16),
    borderRadius: rs(16),
    marginBottom: rs(16),
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: rs(4),
  },
  emptyIcon: {
    fontSize: rs(40),
    marginBottom: rs(10),
  },
  emptyTitle: {
    fontSize: rs(16),
    fontWeight: "700",
    color: "#333",
    marginBottom: rs(6),
  },
  emptySubtitle: {
    fontSize: rs(13),
    color: "#888",
    textAlign: "center",
  },
});
