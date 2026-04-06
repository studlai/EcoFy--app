// DashboardScreen.js
// main home screen of the app, shows todays carbon score with an animated arc gauge
// quick log buttons for logging habits, weekly bar chart, and ai recommendation tips
// pulls data from 3 endpoints in parallel (profile, daily summary, weekly summary)
// also handles the quick log modal, tip sheet after logging, and duplicate activity toast

import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  StatusBar,
  ActivityIndicator,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { habitsAPI } from "../services/api";
import api from "../services/api";
import storage from "../utils/storage";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";
import { ML_BASE_URL } from "../config/api";

import CarbonArc, { ARC_SIZE } from "../components/CarbonArc";
import TipSheet from "../components/TipSheet";
import AlreadyLoggedToast from "../components/AlreadyLoggedToast";
import QuickLogModal from "../components/QuickLogModal";
import {
  ACTIVITY_TIPS,
  getTipForActivity,
} from "../data/activityTips";
import { ALL_CATEGORIES, ALL_QUICK_ACTIONS } from "../data/quickActions";

// carbon zone thresholds based on UAE avg daily carbon per person (~25kg max)
const getZoneColor = (s) =>
  s <= 10 ? "#2E7D32" : s <= 20 ? "#F9A825" : "#D32F2F";
const getZoneName = (s) =>
  s <= 10 ? "Green Zone" : s <= 20 ? "Yellow Zone" : "Red Zone";
const getZoneText = (s) =>
  s <= 10
    ? "Excellent! Keep it up"
    : s <= 20
      ? "Good. Room for improvement"
      : "High carbon today";

// maps the score to a color scheme and label for the main score card
// goes from green (0kg) to red (30kg+) with different messages at each level
const getScoreAppearance = (s) => {
  if (s === 0)
    return {
      label: "Zero emissions",
      sub: "Perfect day, nothing emitted",
      color: "#1B5E20",
      cardBg: "#F0FAF0",
      trackBg: "rgba(27,94,32,0.08)",
      arcColor: "#2E7D32",
    };
  if (s <= 5)
    return {
      label: "Outstanding",
      sub: "Excellent carbon footprint today",
      color: "#2E7D32",
      cardBg: "#F0FAF0",
      trackBg: "rgba(46,125,50,0.08)",
      arcColor: "#2E7D32",
    };
  if (s <= 10)
    return {
      label: "On track",
      sub: "Below average — keep it up",
      color: "#388E3C",
      cardBg: "#F4FAF4",
      trackBg: "rgba(56,142,60,0.08)",
      arcColor: "#43A047",
    };
  if (s <= 15)
    return {
      label: "Getting there",
      sub: "Log more green habits today",
      color: "#7CB342",
      cardBg: "#FAFDF0",
      trackBg: "rgba(124,179,66,0.08)",
      arcColor: "#7CB342",
    };
  if (s <= 20)
    return {
      label: "Needs work",
      sub: "Try greener choices today",
      color: "#F57F17",
      cardBg: "#FDFAF0",
      trackBg: "rgba(245,127,23,0.08)",
      arcColor: "#F9A825",
    };
  if (s <= 30)
    return {
      label: "High impact",
      sub: "Take action to reduce emissions",
      color: "#E64A19",
      cardBg: "#FDF4F0",
      trackBg: "rgba(230,74,25,0.08)",
      arcColor: "#E64A19",
    };
  return {
    label: "Critical",
    sub: "Make greener choices",
    color: "#B71C1C",
    cardBg: "#FDF0F0",
    trackBg: "rgba(183,28,28,0.08)",
    arcColor: "#D32F2F",
  };
};

// Day label helpers
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const DashboardScreen = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [userData, setUserData] = useState(null);
  const [userType, setUserType] = useState("individual");
  const [todayScore, setScore] = useState(0);
  const [carbonSaved, setCarbonSaved] = useState(0);
  const [weeklyData, setWeekly] = useState([]);
  const [todayHabits, setTodayHabits] = useState([]);
  const [weeklyAvg, setWeeklyAvg] = useState(0);
  const [selectedCategory, setCategory] = useState("transport");

  // Quick log modal
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedAction, setSelectedAction] = useState(null);

  // Tip sheet
  const [tipVisible, setTipVisible] = useState(false);
  const [activeTip, setActiveTip] = useState(null);
  const [logResult, setLogResult] = useState(null);
  const [mlRecommendation, setMlRec] = useState(null);

  // Toast
  const [toastVisible, setToastVisible] = useState(false);
  const [toastActivity, setToastActivity] = useState(null);
  const [toastLimitType, setToastLimitType] = useState("activity");

  // bounce animation when score changes, makes it feel alive
  const scoreScale = useRef(new Animated.Value(1)).current;
  const prevScore = useRef(0);
  // tracks which tip we showed last so we dont repeat the same one
  const lastTipIndex = useRef({
    transport: -1,
    food: -1,
    energy: -1,
    waste: -1,
  });

  useEffect(() => {
    const cats = ALL_CATEGORIES[userType] ?? ALL_CATEGORIES.individual;
    setCategory(cats[0].key);
  }, [userType]);

  useEffect(() => {
    initDashboard();
  }, []);

  useEffect(() => {
    const unsub = navigation.addListener("focus", () => {
      loadDashboardData();
    });
    return unsub;
  }, [navigation]);

  useEffect(() => {
    if (todayScore !== prevScore.current) {
      prevScore.current = todayScore;
      Animated.sequence([
        Animated.timing(scoreScale, {
          toValue: 1.12,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.spring(scoreScale, {
          toValue: 1,
          friction: 5,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [todayScore]);

  const initDashboard = async () => {
    const token = await storage.getToken();
    if (!token) {
      navigation.replace("Login");
      return;
    }
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    const storedUser = await storage.getUserData("user");
    if (storedUser) setUserData(storedUser);
    const storedType = await storage.getUserData("userType");
    if (
      storedType &&
      ["individual", "homeowner", "business"].includes(storedType)
    )
      setUserType(storedType);
    await loadDashboardData();
    await Location.requestForegroundPermissionsAsync();
  };

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setLoadError(false);
      // fire all 3 requests at once so dashboard loads faster
      const [profileRes, scoreRes, weeklyRes] = await Promise.allSettled([
        api.get("/auth/profile"),
        api.get(`/habits/daily-summary?t=${Date.now()}`),
        api.get(`/habits/weekly-summary?t=${Date.now()}`),
      ]);

      if (profileRes.status === "fulfilled") {
        const u = profileRes.value?.data?.data ?? profileRes.value?.data;
        setUserData(u);
      }

      if (scoreRes.status === "fulfilled") {
        const body = scoreRes.value?.data ?? {};
        const d = body?.data ?? body;
        const summary = d?.summary ?? {};
        setScore(parseFloat(summary.total_carbon_emitted ?? 0));
        setCarbonSaved(parseFloat(summary.total_carbon_saved ?? 0));
        setTodayHabits(d?.habits ?? []);
        setDataLoaded(true);
      } else {
        setLoadError(true);
      }

      if (weeklyRes.status === "fulfilled") {
        const wb = weeklyRes.value?.data ?? {};
        const scores = wb?.daily_scores ?? wb?.data?.daily_scores ?? [];
        setWeekly(scores);
        // weekly avg used for the "better than usual" comparison stat
        if (scores.length > 0) {
          const sum = scores.reduce(
            (a, d) => a + parseFloat(d.total_carbon ?? 0),
            0,
          );
          setWeeklyAvg(sum / scores.length);
        }
      }
    } catch (e) {
      console.error("Dashboard load error:", e);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  const handleActionPress = (action) => {
    setSelectedAction(action);
    setModalVisible(true);
  };

  const handleModalConfirm = (value) => {
    setModalVisible(false);
    if (!selectedAction) return;
    const a = selectedAction;
    const distanceKm = a.paramKey === "distance_km" ? value : undefined;
    const quantityKg = a.paramKey === "quantity_kg" ? value : undefined;
    const durationHours = a.paramKey === "duration_hours" ? value : undefined;
    logHabit(
      a.activity,
      selectedCategory,
      distanceKm,
      quantityKg,
      durationHours,
    );
  };

  // logs a habit to the backend then fetches ml recommendations from flask
  // also grabs gps location for fraud verification and shows a tip sheet after
  const logHabit = async (
    activity,
    categoryKey,
    distanceKm,
    quantityKg,
    durationHours,
  ) => {
    try {
      setLoading(true);
      const CATEGORIES = ALL_CATEGORIES[userType] ?? ALL_CATEGORIES.individual;
      const catDef = CATEGORIES.find((c) => c.key === categoryKey);
      const backendType = catDef?.backendType ?? categoryKey;
      // try to grab gps for fraud verification, not critical if it fails
      let gpsData = null;
      try {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        gpsData = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          accuracy: loc.coords.accuracy,
        };
      } catch {
        console.log("GPS unavailable");
      }

      const payload = { type: backendType, activity, gps_data: gpsData };
      if (distanceKm) payload.distance_km = distanceKm;
      if (quantityKg) payload.quantity_kg = quantityKg;
      if (durationHours) payload.duration_hours = durationHours;

      let response;
      try {
        response = await habitsAPI.logHabit(payload);
      } catch (apiErr) {
        if (apiErr?.response?.status === 409) {
          setToastLimitType("category");
          setToastActivity(apiErr?.response?.data?.category || categoryKey);
          setToastVisible(true);
          setLoading(false);
          return;
        }
        throw apiErr;
      }

      const habit = response?.habit ?? response;
      const tokens = habit?.tokens_earned ?? response?.tokens_earned ?? 0;
      const carbon = habit?.carbon_impact ?? habit?.carbon_saved ?? 0;

      // small delay so backend has time to update the summary
      await new Promise((r) => setTimeout(r, 400));
      await loadDashboardData();

      // after logging, call the ml service for a personalized recommendation
      // we send the last 20 habits so it has context for the suggestion
      let mlRec = null;
      try {
        const historyRes = await api.get("/habits/history?limit=20");
        const rawHabits =
          historyRes?.data?.data?.habits ?? historyRes?.data?.habits ?? [];
        console.log("ML: Got", rawHabits.length, "habits from history");
        if (rawHabits.length > 0) {
          const MEAT_TYPES = new Set([
            "beef",
            "lamb",
            "chicken",
            "meat",
            "red_meat",
            "goat",
          ]);
          const user_habits = rawHabits.map((h) => ({
            transport_mode:
              h.habit_type === "transport" ? h.habit_action || "car" : "none",
            meal_type:
              h.habit_type === "food"
                ? MEAT_TYPES.has(h.habit_action)
                  ? "meat"
                  : h.habit_action || "none"
                : "none",
            transport_carbon:
              h.habit_type === "transport"
                ? parseFloat(h.carbon_emitted || h.carbon_impact || 0)
                : 0,
            food_carbon:
              h.habit_type === "food"
                ? parseFloat(h.carbon_emitted || h.carbon_impact || 0)
                : 0,
            energy_carbon:
              h.habit_type === "energy"
                ? parseFloat(h.carbon_emitted || h.carbon_impact || 0)
                : 0,
            distance_km: parseFloat(h.distance_km || 0),
          }));
          console.log(
            "ML: Sending",
            user_habits.length,
            "habits to",
            ML_BASE_URL + "/api/ml/recommendations",
          );
          const mlRes = await fetch(ML_BASE_URL + "/api/ml/recommendations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              user_habits,
              current_activity: activity,
              current_category: backendType,
            }),
          });
          console.log("ML: Response status", mlRes.status);
          if (mlRes.ok) {
            const mlData = await mlRes.json();
            console.log(
              "ML: Got",
              mlData.recommendations?.length || 0,
              "recommendations",
            );
            if (mlData.recommendations?.length > 0) {
              // Flask puts the activity-relevant rec first
              mlRec = mlData.recommendations[0];
            }
          } else {
            const errText = await mlRes.text();
            console.log("ML: Error response:", errText);
          }
        }
      } catch (mlErr) {
        console.log("ML error:", mlErr.message || mlErr);
      }

      const { tip, nextIndex } = getTipForActivity(
        activity,
        backendType,
        lastTipIndex.current[activity] ?? -1,
      );
      lastTipIndex.current = {
        ...lastTipIndex.current,
        [activity]: nextIndex,
      };

      setLogResult({ tokens, carbon });
      setMlRec(mlRec);
      setActiveTip(tip);
      setTipVisible(true);
    } catch (error) {
      Alert.alert(
        "Error",
        error.response?.data?.message ||
          error.response?.data?.error ||
          "Failed to log habit.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleTipDismiss = () => {
    setTipVisible(false);
  };

  const zoneColor = getZoneColor(todayScore);
  const appearance = getScoreAppearance(todayScore);
  const tokenCount = Number(userData?.eco_tokens ?? userData?.tokens ?? 0);
  const firstName = String(userData?.name || "").split(" ")[0] || "there";
  const CATEGORIES = ALL_CATEGORIES[userType] ?? ALL_CATEGORIES.individual;

  // percentage diff from weekly avg, negative means user is doing better today
  const comparisonPct =
    weeklyAvg > 0
      ? Math.round(((todayScore - weeklyAvg) / weeklyAvg) * 100)
      : null;

  // Show empty state only when data has loaded but no habits exist
  const showEmptyState =
    dataLoaded && todayHabits.length === 0 && todayScore === 0;

  return (
    <SafeAreaView style={st.container} edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <AlreadyLoggedToast
        visible={toastVisible}
        activity={toastActivity}
        limitType={toastLimitType}
        onHide={() => setToastVisible(false)}
      />
      {loading && (
        <View style={st.loadingOverlay}>
          <ActivityIndicator size="large" color="#2E7D32" />
        </View>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#2E7D32"
          />
        }
        contentContainerStyle={{ paddingBottom: rs(40) }}
      >
        {/* HEADER */}
        <View style={st.header}>
          <View style={st.headerLeft}>
            <Text
              style={st.greeting}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              Hello, {firstName}! 👋
            </Text>
            <Text style={st.headerSub}>Track your carbon footprint today</Text>
          </View>
          <TouchableOpacity
            style={st.tokenPill}
            onPress={() => navigation.navigate("TokensWallet")}
            activeOpacity={0.85}
          >
            <Text style={st.tokenPillText}>
              <Text
                style={{
                  fontSize: rs(14),
                  lineHeight: rs(20),
                  includeFontPadding: false,
                }}
              >
                {"🪙 "}
              </Text>
              {tokenCount}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ERROR STATE */}
        {loadError && !dataLoaded && (
          <View style={st.errorCard}>
            <Text style={st.errorEmoji}>📡</Text>
            <Text style={st.errorTitle}>Couldn't load data</Text>
            <Text style={st.errorSub}>
              Pull down to refresh or check your connection
            </Text>
          </View>
        )}

        {/* EMPTY STATE */}
        {showEmptyState && !loadError && (
          <View style={st.emptyCard}>
            <Text style={st.emptyEmoji}>🌱</Text>
            <Text style={st.emptyTitle}>Start your green journey!</Text>
            <Text style={st.emptySub}>
              Log your first habit below to see your carbon score
            </Text>
          </View>
        )}

        {/* SCORE CARD, only show when we have data or after loading */}
        {!showEmptyState && !loadError && (
          <View style={[st.scoreCard, { backgroundColor: appearance.cardBg }]}>
            <View style={st.scoreLabelRow}>
              <View
                style={[st.zoneDotInline, { backgroundColor: zoneColor }]}
              />
              <Text style={[st.scoreLabelText, { color: appearance.color }]}>
                {appearance.label}
              </Text>
            </View>
            <Text style={st.scoreSubText}>{appearance.sub}</Text>
            <View style={st.arcWrapper}>
              <CarbonArc
                score={todayScore}
                maxScore={25}
                color={appearance.arcColor}
              />
              <View style={st.arcCenter} pointerEvents="none">
                <Animated.Text
                  style={[
                    st.arcScore,
                    { color: zoneColor, transform: [{ scale: scoreScale }] },
                  ]}
                >
                  {todayScore.toFixed(1)}
                </Animated.Text>
                <Text style={st.arcUnit}>kg CO₂</Text>
                <Text style={st.arcUnitSub}>emitted today</Text>
              </View>
            </View>
            <View
              style={[
                st.progressTrack,
                { backgroundColor: appearance.trackBg },
              ]}
            >
              <View
                style={[
                  st.progressFill,
                  {
                    width: `${Math.min(Math.max((todayScore / 25) * 100, 0), 100)}%`,
                    backgroundColor: zoneColor,
                  },
                ]}
              />
            </View>
            <View style={st.progressLabels}>
              <Text style={st.progressLbl}>0 kg</Text>
              <Text style={st.progressLbl}>25 kg max</Text>
            </View>

            {/* Stats bottom row with comparison */}
            <View
              style={[
                st.statsBottom,
                { borderTopColor: appearance.color + "20" },
              ]}
            >
              <View style={st.statItem}>
                <Text style={[st.statVal, { color: "#2E7D32" }]}>
                  {carbonSaved > 0 ? carbonSaved.toFixed(1) : "0.0"}
                </Text>
                <Text style={[st.statLbl, { color: "#2E7D32" }]}>
                  kg saved ♻️
                </Text>
              </View>
              <View style={st.statDivider} />

              {/* Comparison vs weekly avg */}
              {comparisonPct !== null ? (
                <View style={st.statItem}>
                  <Text
                    style={[
                      st.statVal,
                      {
                        color: comparisonPct <= 0 ? "#2E7D32" : "#E65100",
                      },
                    ]}
                  >
                    {comparisonPct <= 0 ? "" : "+"}
                    {Math.abs(comparisonPct)}% {comparisonPct <= 0 ? "↓" : "↑"}
                  </Text>
                  <Text style={st.statLbl}>
                    {comparisonPct <= 0
                      ? "better than usual"
                      : "more than usual"}
                  </Text>
                </View>
              ) : (
                <View style={st.statItem}>
                  <Text style={[st.statVal, { color: "#9E9E9E" }]}>--</Text>
                  <Text style={st.statLbl}>log more to compare</Text>
                </View>
              )}
              <View style={st.statDivider} />
              <View
                style={[
                  st.zonePill,
                  {
                    backgroundColor: zoneColor + "15",
                    borderColor: zoneColor + "40",
                  },
                ]}
              >
                <Text style={[st.zoneName, { color: zoneColor }]}>
                  {getZoneName(todayScore)}
                </Text>
                <Text style={st.zoneMsg}>{getZoneText(todayScore)}</Text>
              </View>
            </View>
          </View>
        )}

        {/* TODAY'S ACTIVITY */}
        {todayHabits.length > 0 && (
          <View style={st.todayCard}>
            <Text style={st.todayTitle}>Today's Activity</Text>
            {todayHabits.slice(0, 8).map((h, i) => {
              const actLabel = (h.activity || "")
                .split("_")
                .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                .join(" ");
              const saved = parseFloat(h.carbon_saved ?? 0);
              const isSaving = saved > 0;
              return (
                <View key={h.habit_id || i} style={st.habitRow}>
                  <View
                    style={[
                      st.habitDot,
                      {
                        backgroundColor: isSaving ? "#2E7D32" : "#F9A825",
                      },
                    ]}
                  />
                  <Text style={st.habitLabel} numberOfLines={1}>
                    {actLabel}
                  </Text>
                  <Text style={st.habitType}>{h.type}</Text>
                  <Text
                    style={[
                      st.habitCarbon,
                      { color: isSaving ? "#2E7D32" : "#E65100" },
                    ]}
                  >
                    {isSaving ? "-" : "+"}
                    {Math.abs(saved).toFixed(2)} kg
                  </Text>
                </View>
              );
            })}
            {todayHabits.length > 8 && (
              <Text style={st.moreText}>
                +{todayHabits.length - 8} more activities
              </Text>
            )}
          </View>
        )}

        {/* WEEKLY TREND */}
        <View style={st.weeklyCardFull}>
          <Text style={st.weeklyTitle}>This Week</Text>
          {weeklyData.length > 0 ? (
            <TouchableOpacity
              style={st.miniChart}
              onPress={() =>
                navigation.navigate("WeeklyChart", { data: weeklyData })
              }
              activeOpacity={0.8}
            >
              {weeklyData.slice(-7).map((day, i) => {
                const val = parseFloat(day.total_carbon ?? 0);
                const h = Math.min((val / 25) * 100, 100);
                // without T12:00 it parses as UTC midnight and shifts back a day in gulf timezone
                const dayDate = new Date(
                  String(day.date || day.day).split("T")[0] + "T12:00:00",
                );
                const dayLabel = isNaN(dayDate.getTime())
                  ? ["M", "T", "W", "T", "F", "S", "S"][i] || ""
                  : DAY_LABELS[dayDate.getDay()];
                return (
                  <View key={i} style={st.barCol}>
                    <Text style={st.barValue}>
                      {val > 0 ? val.toFixed(1) : ""}
                    </Text>
                    <View style={st.barWrap}>
                      <View
                        style={[
                          st.bar,
                          {
                            height: `${Math.max(h, 6)}%`,
                            backgroundColor: getZoneColor(val),
                          },
                        ]}
                      />
                    </View>
                    <Text style={st.barLabel}>{dayLabel}</Text>
                  </View>
                );
              })}
            </TouchableOpacity>
          ) : (
            <View style={st.noDataWrap}>
              <Text style={st.noDataText}>
                {"Log habits to\nsee your trend"}
              </Text>
            </View>
          )}

          <View style={st.weeklyBottomRow}>
            <Text style={st.weeklyTap}>Tap to expand</Text>
          </View>
        </View>

        {/* YEAR AHEAD CARD */}
        <TouchableOpacity
          style={st.yearAheadCard}
          onPress={() => navigation.navigate("CarbonFuture")}
          activeOpacity={0.7}
        >
          <View style={st.yearAheadCardLeft}>
            <Text style={{ fontSize: rs(24) }}>🔍</Text>
          </View>
          <View style={st.yearAheadCardCenter}>
            <Text style={st.yearAheadCardTitle}>Year Ahead Forecast</Text>
            <Text style={st.yearAheadCardSub}>
              See your predicted carbon footprint for the next 12 months
            </Text>
          </View>
          <Text style={st.yearAheadCardArrow}>›</Text>
        </TouchableOpacity>

        {/* QUICK LOG */}
        <View style={st.sectionHeader}>
          <Text style={st.sectionTitle}>Quick Log</Text>
          <TouchableOpacity
            style={st.customBtn}
            onPress={() => navigation.navigate("CustomHabit")}
            activeOpacity={0.8}
          >
            <Text style={st.customBtnText}>+ Custom</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={st.catTabsContent}
          style={st.catTabs}
        >
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.key}
              style={[
                st.catTab,
                selectedCategory === cat.key && st.catTabActive,
              ]}
              onPress={() => setCategory(cat.key)}
              activeOpacity={0.8}
            >
              <Text style={st.catTabIcon}>{cat.icon}</Text>
              <Text
                style={[
                  st.catTabLabel,
                  selectedCategory === cat.key && st.catTabLabelActive,
                ]}
              >
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={st.actionGrid}>
          {(
            ALL_QUICK_ACTIONS[selectedCategory] ??
            ALL_QUICK_ACTIONS[
              CATEGORIES.find((c) => c.key === selectedCategory)?.backendType ??
                "energy"
            ] ??
            []
          ).map((action, i) => (
            <TouchableOpacity
              key={i}
              style={st.actionBtn}
              onPress={() => handleActionPress(action)}
              disabled={loading}
              activeOpacity={0.8}
            >
              <Text style={st.actionIcon}>{action.icon}</Text>
              <Text style={st.actionLabel}>{action.label}</Text>
              <Text style={st.actionDesc}>{action.desc}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* MODALS */}
      <QuickLogModal
        visible={modalVisible}
        action={selectedAction}
        onConfirm={handleModalConfirm}
        onCancel={() => setModalVisible(false)}
      />
      <TipSheet
        visible={tipVisible}
        tip={activeTip}
        mlRecommendation={mlRecommendation}
        logResult={logResult}
        onDismiss={handleTipDismiss}
      />
    </SafeAreaView>
  );
};

const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F8FA" },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.65)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 99,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: rs(20),
    paddingTop: rs(14),
    paddingBottom: rs(12),
    backgroundColor: "#FFF",
  },
  headerLeft: { flex: 1, paddingRight: rs(10) },
  greeting: {
    fontSize: rs(20),
    fontWeight: "800",
    color: "#1B5E20",
    letterSpacing: -0.3,
  },
  headerSub: { fontSize: rs(12), color: "#9E9E9E", marginTop: rs(2) },
  tokenPill: {
    flexShrink: 0,
    backgroundColor: "#FFF8E1",
    borderRadius: rs(20),
    paddingHorizontal: rs(13),
    paddingVertical: rs(8),
    borderWidth: 1,
    borderColor: "#FFE082",
  },
  tokenPillText: { fontSize: rs(14), fontWeight: "800", color: "#F9A825" },

  // Error state
  errorCard: {
    marginHorizontal: rs(16),
    marginTop: rs(14),
    backgroundColor: "#FFF3E0",
    borderRadius: rs(20),
    padding: rs(28),
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FFE0B2",
  },
  errorEmoji: { fontSize: rs(36), marginBottom: rs(10) },
  errorTitle: {
    fontSize: rs(16),
    fontWeight: "800",
    color: "#E65100",
    marginBottom: rs(4),
  },
  errorSub: { fontSize: rs(12), color: "#9E9E9E", textAlign: "center" },

  // Empty state
  emptyCard: {
    marginHorizontal: rs(16),
    marginTop: rs(14),
    backgroundColor: "#F0FFF4",
    borderRadius: rs(20),
    padding: rs(28),
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  emptyEmoji: { fontSize: rs(40), marginBottom: rs(10) },
  emptyTitle: {
    fontSize: rs(16),
    fontWeight: "800",
    color: "#1B5E20",
    marginBottom: rs(4),
  },
  emptySub: { fontSize: rs(12), color: "#9E9E9E", textAlign: "center" },

  // Score card
  scoreCard: {
    marginHorizontal: rs(16),
    marginTop: rs(14),
    borderRadius: rs(24),
    paddingTop: rs(22),
    paddingBottom: rs(18),
    paddingHorizontal: rs(20),
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
  },
  scoreLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(7),
    marginBottom: rs(3),
  },
  zoneDotInline: { width: rs(8), height: rs(8), borderRadius: rs(4) },
  scoreLabelText: {
    fontSize: rs(18),
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  scoreSubText: { fontSize: rs(12), color: "#9E9E9E", marginBottom: rs(18) },
  arcWrapper: {
    width: ARC_SIZE,
    height: ARC_SIZE,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: rs(10),
  },
  arcCenter: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  arcScore: { fontSize: rs(38), fontWeight: "900", lineHeight: rs(42) },
  arcUnit: {
    fontSize: rs(13),
    fontWeight: "700",
    color: "#555",
    marginTop: rs(2),
  },
  arcUnitSub: { fontSize: rs(10), color: "#BDBDBD", marginTop: rs(1) },
  progressTrack: {
    width: "100%",
    height: rs(5),
    borderRadius: rs(3),
    overflow: "hidden",
    marginBottom: rs(4),
  },
  progressFill: { height: "100%", borderRadius: rs(3) },
  progressLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginBottom: rs(16),
  },
  progressLbl: { fontSize: rs(10), color: "#BDBDBD" },
  statsBottom: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    borderTopWidth: 1,
    paddingTop: rs(14),
    gap: rs(10),
  },
  statItem: { alignItems: "center", minWidth: rs(56) },
  statVal: { fontSize: rs(18), fontWeight: "800", lineHeight: rs(22) },
  statLbl: { fontSize: rs(10), color: "#9E9E9E", marginTop: rs(2) },
  statDivider: { width: 1, height: rs(32), backgroundColor: "#E0E0E0" },
  zonePill: {
    flex: 1,
    borderRadius: rs(12),
    borderWidth: 1,
    paddingHorizontal: rs(10),
    paddingVertical: rs(8),
    alignItems: "flex-start",
  },
  zoneName: { fontSize: rs(12), fontWeight: "700" },
  zoneMsg: { fontSize: rs(10), color: "#9E9E9E", marginTop: rs(2) },

  // Today's activity
  todayCard: {
    marginHorizontal: rs(16),
    marginTop: rs(12),
    backgroundColor: "#FFF",
    borderRadius: rs(20),
    padding: rs(16),
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  todayTitle: {
    fontSize: rs(13),
    fontWeight: "700",
    color: "#333",
    marginBottom: rs(12),
  },
  habitRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: rs(8),
    borderBottomWidth: 1,
    borderBottomColor: "#F5F5F5",
    gap: rs(8),
  },
  habitDot: {
    width: rs(8),
    height: rs(8),
    borderRadius: rs(4),
  },
  habitLabel: {
    flex: 1,
    fontSize: rs(13),
    fontWeight: "600",
    color: "#333",
  },
  habitType: {
    fontSize: rs(10),
    color: "#BDBDBD",
    fontWeight: "600",
    textTransform: "uppercase",
  },
  habitCarbon: {
    fontSize: rs(13),
    fontWeight: "700",
    minWidth: rs(60),
    textAlign: "right",
  },
  moreText: {
    fontSize: rs(11),
    color: "#9E9E9E",
    textAlign: "center",
    marginTop: rs(8),
  },

  // Weekly chart
  weeklyCardFull: {
    marginHorizontal: rs(16),
    marginTop: rs(12),
    marginBottom: rs(4),
    backgroundColor: "#FFF",
    borderRadius: rs(20),
    padding: rs(16),
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
  },
  weeklyTitle: {
    fontSize: rs(13),
    fontWeight: "700",
    color: "#333",
    marginBottom: rs(10),
  },
  miniChart: {
    flexDirection: "row",
    height: rs(90),
    alignItems: "flex-end",
    gap: rs(3),
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    height: "100%",
    justifyContent: "flex-end",
  },
  barValue: {
    fontSize: rs(9),
    fontWeight: "700",
    color: "#9E9E9E",
    marginBottom: rs(2),
  },
  barWrap: {
    width: "100%",
    flex: 1,
    backgroundColor: "#F5F5F5",
    borderRadius: rs(3),
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  bar: { width: "100%", borderRadius: rs(3) },
  barLabel: {
    fontSize: rs(9),
    fontWeight: "600",
    color: "#BDBDBD",
    marginTop: rs(4),
  },
  noDataWrap: {
    height: rs(60),
    justifyContent: "center",
    alignItems: "center",
  },
  noDataText: {
    fontSize: rs(11),
    color: "#BDBDBD",
    textAlign: "center",
    lineHeight: rs(16),
  },
  weeklyTap: { fontSize: rs(10), color: "#BDBDBD" },
  weeklyBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: rs(8),
  },
  yearAheadCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0FFF4",
    marginHorizontal: rs(20),
    marginTop: rs(16),
    paddingHorizontal: rs(14),
    paddingVertical: rs(14),
    borderRadius: rs(16),
    borderWidth: 1,
    borderColor: "#C8E6C9",
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  yearAheadCardLeft: {
    width: rs(44),
    height: rs(44),
    borderRadius: rs(12),
    backgroundColor: "#DCFCE7",
    justifyContent: "center",
    alignItems: "center",
    marginRight: rs(12),
  },
  yearAheadCardCenter: { flex: 1 },
  yearAheadCardTitle: {
    fontSize: rs(14),
    fontWeight: "800",
    color: "#1B5E20",
  },
  yearAheadCardSub: {
    fontSize: rs(11),
    color: "#6B7280",
    marginTop: rs(2),
    lineHeight: rs(15),
  },
  yearAheadCardArrow: {
    fontSize: rs(20),
    fontWeight: "600",
    color: "#2E7D32",
    marginLeft: rs(8),
  },

  // Quick log
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: rs(20),
    marginTop: rs(22),
    marginBottom: rs(12),
  },
  sectionTitle: { fontSize: rs(17), fontWeight: "800", color: "#1B1B1B" },
  customBtn: {
    backgroundColor: "#E8F5E9",
    borderRadius: rs(16),
    paddingHorizontal: rs(12),
    paddingVertical: rs(6),
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  customBtnText: { fontSize: rs(13), fontWeight: "700", color: "#2E7D32" },
  catTabs: { marginBottom: rs(12) },
  catTabsContent: { paddingHorizontal: rs(16), gap: rs(8) },
  catTab: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: rs(14),
    paddingVertical: rs(9),
    backgroundColor: "#FFF",
    borderRadius: rs(20),
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
    gap: rs(5),
    elevation: 1,
  },
  catTabActive: { backgroundColor: "#1B5E20", borderColor: "#1B5E20" },
  catTabIcon: { fontSize: rs(16) },
  catTabLabel: { fontSize: rs(13), fontWeight: "600", color: "#616161" },
  catTabLabelActive: { color: "#FFF" },
  actionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: rs(16),
    gap: rs(10),
  },
  actionBtn: {
    width: (width - rs(32) - rs(20)) / 3,
    backgroundColor: "#FFF",
    borderRadius: rs(16),
    paddingVertical: rs(14),
    paddingHorizontal: rs(6),
    alignItems: "center",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },
  actionIcon: { fontSize: rs(26), marginBottom: rs(5) },
  actionLabel: {
    fontSize: rs(11),
    fontWeight: "700",
    color: "#222",
    textAlign: "center",
    marginBottom: rs(2),
  },
  actionDesc: {
    fontSize: rs(9),
    fontWeight: "400",
    color: "#9E9E9E",
    textAlign: "center",
    lineHeight: rs(12),
  },
});

export default DashboardScreen;
