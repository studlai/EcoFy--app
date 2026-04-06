// CustomHabitScreen.js
// full habit logging screen with manual category selection and smart log (nlp text input)
// users can either pick a category and activity manually or type a sentence like "walked 3km"
// the smart log sends text to the flask ml parse habit endpoint which extracts the activity
// supports different category sets for individual, homeowner and business user types

import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import api from "../services/api";
import storage from "../utils/storage";
import { scale as rs } from "../utils/responsive";
import { ML_BASE_URL as ML_URL } from "../config/api";

// all categories across all user types
const ALL_CATEGORY_DEFS = {
  individual: [
    {
      key: "transport",
      label: "Transport",
      icon: "🚗",
      color: "#1565C0",
      bg: "#E3F2FD",
      backendType: "transport",
    },
    {
      key: "food",
      label: "Food",
      icon: "🍽️",
      color: "#2E7D32",
      bg: "#E8F5E9",
      backendType: "food",
    },
    {
      key: "energy",
      label: "Energy",
      icon: "⚡",
      color: "#E65100",
      bg: "#FFF3E0",
      backendType: "energy",
    },
    {
      key: "waste",
      label: "Waste",
      icon: "♻️",
      color: "#6A1B9A",
      bg: "#F3E5F5",
      backendType: "waste",
    },
  ],
  homeowner: [
    {
      key: "energy",
      label: "Home Energy",
      icon: "⚡",
      color: "#E65100",
      bg: "#FFF3E0",
      backendType: "energy",
    },
    {
      key: "appliances",
      label: "Appliances",
      icon: "🏠",
      color: "#1565C0",
      bg: "#E3F2FD",
      backendType: "energy",
    },
    {
      key: "water",
      label: "Water Usage",
      icon: "💧",
      color: "#0277BD",
      bg: "#E1F5FE",
      backendType: "energy",
    },
    {
      key: "waste",
      label: "Waste",
      icon: "♻️",
      color: "#6A1B9A",
      bg: "#F3E5F5",
      backendType: "waste",
    },
  ],
  business: [
    {
      key: "fleet",
      label: "Fleet",
      icon: "🚛",
      color: "#1565C0",
      bg: "#E3F2FD",
      backendType: "transport",
    },
    {
      key: "office_energy",
      label: "Office Energy",
      icon: "🏢",
      color: "#E65100",
      bg: "#FFF3E0",
      backendType: "energy",
    },
    {
      key: "waste",
      label: "Waste",
      icon: "♻️",
      color: "#6A1B9A",
      bg: "#F3E5F5",
      backendType: "waste",
    },
  ],
};

// all activities (needed for nlp result display)
const ALL_ACTIVITIES = {
  transport: [
    {
      value: "bus",
      label: "Bus / Minibus",
      icon: "🚌",
      param: "distance_km",
      defaultVal: "5",
      unit: "km",
    },
    {
      value: "walk",
      label: "Walking",
      icon: "🚶",
      param: "distance_km",
      defaultVal: "2",
      unit: "km",
    },
    {
      value: "bicycle",
      label: "Cycling",
      icon: "🚴",
      param: "distance_km",
      defaultVal: "5",
      unit: "km",
    },
    {
      value: "metro",
      label: "Metro / Train",
      icon: "🚇",
      param: "distance_km",
      defaultVal: "8",
      unit: "km",
    },
    {
      value: "carpool",
      label: "Carpooling",
      icon: "🚙",
      param: "distance_km",
      defaultVal: "10",
      unit: "km",
    },
    {
      value: "car",
      label: "Private Car (Solo)",
      icon: "🚗",
      param: "distance_km",
      defaultVal: "10",
      unit: "km",
    },
  ],
  food: [
    {
      value: "vegetables",
      label: "Veggie Meal",
      icon: "🥗",
      param: "quantity_kg",
      defaultVal: "0.3",
      unit: "kg",
    },
    {
      value: "fruits",
      label: "Fresh Fruits",
      icon: "🍎",
      param: "quantity_kg",
      defaultVal: "0.3",
      unit: "kg",
    },
    {
      value: "fish",
      label: "Fish / Seafood",
      icon: "🐟",
      param: "quantity_kg",
      defaultVal: "0.2",
      unit: "kg",
    },
    {
      value: "rice",
      label: "Rice / Grains",
      icon: "🍚",
      param: "quantity_kg",
      defaultVal: "0.2",
      unit: "kg",
    },
    {
      value: "chicken",
      label: "Chicken Meal",
      icon: "🍗",
      param: "quantity_kg",
      defaultVal: "0.2",
      unit: "kg",
    },
    {
      value: "beef",
      label: "Beef / Red Meat",
      icon: "🥩",
      param: "quantity_kg",
      defaultVal: "0.2",
      unit: "kg",
    },
  ],
  energy: [
    {
      value: "solar_panel",
      label: "Solar Panels",
      icon: "☀️",
      param: "duration_hours",
      defaultVal: "8",
      unit: "hrs",
    },
    {
      value: "led_bulb",
      label: "LED Lighting",
      icon: "💡",
      param: "duration_hours",
      defaultVal: "5",
      unit: "hrs",
    },
    {
      value: "ac_efficient",
      label: "Eco AC at 24\u00B0C",
      icon: "❄️",
      param: "duration_hours",
      defaultVal: "4",
      unit: "hrs",
    },
    {
      value: "unplug_devices",
      label: "Devices Switched Off",
      icon: "🔌",
      param: "duration_hours",
      defaultVal: "8",
      unit: "hrs",
    },
  ],
  waste: [
    {
      value: "recycle_plastic",
      label: "Plastic Recycling",
      icon: "♻️",
      param: "quantity_kg",
      defaultVal: "1",
      unit: "kg",
    },
    {
      value: "recycle_paper",
      label: "Paper & Cardboard",
      icon: "📄",
      param: "quantity_kg",
      defaultVal: "1",
      unit: "kg",
    },
    {
      value: "compost",
      label: "Food Composting",
      icon: "🌱",
      param: "quantity_kg",
      defaultVal: "0.5",
      unit: "kg",
    },
  ],
  appliances: [
    {
      value: "ac_efficient",
      label: "Air Conditioner (Eco)",
      icon: "❄️",
      param: "duration_hours",
      defaultVal: "4",
      unit: "hrs",
    },
    {
      value: "led_bulb",
      label: "LED Lights (Full Home)",
      icon: "💡",
      param: "duration_hours",
      defaultVal: "6",
      unit: "hrs",
    },
    {
      value: "unplug_devices",
      label: "Standby Devices Off",
      icon: "🔌",
      param: "duration_hours",
      defaultVal: "8",
      unit: "hrs",
    },
    {
      value: "solar_panel",
      label: "Solar Panels Active",
      icon: "☀️",
      param: "duration_hours",
      defaultVal: "8",
      unit: "hrs",
    },
  ],
  water: [
    {
      value: "unplug_devices",
      label: "Short Showers (< 5 min)",
      icon: "🚿",
      param: "duration_hours",
      defaultVal: "0.1",
      unit: "hrs",
    },
    {
      value: "led_bulb",
      label: "Drip-Free Day",
      icon: "💧",
      param: "duration_hours",
      defaultVal: "24",
      unit: "hrs",
    },
    {
      value: "ac_efficient",
      label: "Garden Drip Irrigation",
      icon: "🌿",
      param: "duration_hours",
      defaultVal: "1",
      unit: "hrs",
    },
    {
      value: "solar_panel",
      label: "Grey Water Reuse",
      icon: "🔄",
      param: "duration_hours",
      defaultVal: "4",
      unit: "hrs",
    },
  ],
  fleet: [
    {
      value: "car",
      label: "Company Car Trip",
      icon: "🚗",
      param: "distance_km",
      defaultVal: "30",
      unit: "km",
    },
    {
      value: "carpool",
      label: "Staff Carpooling",
      icon: "🚙",
      param: "distance_km",
      defaultVal: "25",
      unit: "km",
    },
    {
      value: "bus",
      label: "Staff Shuttle / Bus",
      icon: "🚌",
      param: "distance_km",
      defaultVal: "40",
      unit: "km",
    },
    {
      value: "bicycle",
      label: "Cycle-to-Work Scheme",
      icon: "🚴",
      param: "distance_km",
      defaultVal: "10",
      unit: "km",
    },
    {
      value: "car",
      label: "Delivery Van Trip",
      icon: "🚐",
      param: "distance_km",
      defaultVal: "50",
      unit: "km",
    },
  ],
  office_energy: [
    {
      value: "ac_efficient",
      label: "Office AC at 24\u00B0C",
      icon: "❄️",
      param: "duration_hours",
      defaultVal: "8",
      unit: "hrs",
    },
    {
      value: "led_bulb",
      label: "Office LED Lighting",
      icon: "💡",
      param: "duration_hours",
      defaultVal: "8",
      unit: "hrs",
    },
    {
      value: "solar_panel",
      label: "Rooftop Solar (Office)",
      icon: "☀️",
      param: "duration_hours",
      defaultVal: "8",
      unit: "hrs",
    },
    {
      value: "unplug_devices",
      label: "Servers / Equipment Off",
      icon: "🖥️",
      param: "duration_hours",
      defaultVal: "8",
      unit: "hrs",
    },
  ],
};

// smart log example phrases per user type
const SMART_LOG_EXAMPLES = {
  individual: [
    "I took the bus to work, about 8 km",
    "Had a veggie salad for lunch, 300g",
    "Left my solar panels on all day, 10 hours",
    "Recycled 2 kg of plastic bottles today",
  ],
  homeowner: [
    "Ran the AC at 24\u00B0C for 6 hours today",
    "Composted my kitchen scraps, about 0.4 kg",
    "Solar panels were active for 9 hours",
    "Recycled cardboard boxes from shopping, 2 kg",
  ],
  business: [
    "Three staff carpooled 25 km to a client",
    "Office AC ran at 24\u00B0C for the full workday",
    "Delivery van covered a 60 km route today",
    "Recycled all office paper this week, 5 kg",
  ],
};

// success sheet
function SuccessSheet({ visible, result, onDismiss }) {
  const slideAnim = useRef(new Animated.Value(400)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 260,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8,
          tension: 55,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 400,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  if (!result) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onDismiss}
    >
      <Animated.View style={[sh.backdrop, { opacity: fadeAnim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} />
      </Animated.View>
      <Animated.View
        style={[sh.sheet, { transform: [{ translateY: slideAnim }] }]}
      >
        <View style={sh.handle} />
        <Text style={sh.title}>{"Habit Logged! 🎉"}</Text>
        <Text style={sh.sub}>Your habit has been saved</Text>

        <View style={sh.chips}>
          <View
            style={[
              sh.chip,
              { backgroundColor: result.isGreen ? "#E8F5E9" : "#FFF3E0" },
            ]}
          >
            <Text style={sh.chipIcon}>{result.isGreen ? "🌱" : "🌡️"}</Text>
            <Text
              style={[
                sh.chipVal,
                { color: result.isGreen ? "#2E7D32" : "#E65100" },
              ]}
            >
              {result.isGreen ? "-" : "+"}
              {parseFloat(result.carbon || 0).toFixed(2)} kg
            </Text>
            <Text style={sh.chipLbl}>
              {result.isGreen ? "CO\u2082 saved" : "CO\u2082 emitted"}
            </Text>
          </View>
          <View style={[sh.chip, { backgroundColor: "#FFF8E1" }]}>
            <Text style={sh.chipIcon}>{"🪙"}</Text>
            <Text style={[sh.chipVal, { color: "#F9A825" }]}>
              +{result.tokens}
            </Text>
            <Text style={sh.chipLbl}>Tokens earned</Text>
          </View>
        </View>

        {result.mlRec && (
          <View style={sh.mlCard}>
            <View style={sh.mlHeader}>
              <View style={sh.mlBadge}>
                <Text style={sh.mlBadgeText}>{"✨ AI Recommendation"}</Text>
              </View>
            </View>
            <View style={sh.mlBody}>
              <Text style={sh.mlIcon}>
                {result.mlRec.category === "transport"
                  ? "🚌"
                  : result.mlRec.category === "food"
                    ? "🥗"
                    : result.mlRec.category === "energy"
                      ? "⚡"
                      : "♻️"}
              </Text>
              <View style={{ flex: 1 }}>
                <Text style={sh.mlTitle}>{result.mlRec.title}</Text>
                <Text style={sh.mlDesc}>{result.mlRec.description}</Text>
              </View>
            </View>
            <View style={sh.mlMeta}>
              <View style={sh.mlMetaChip}>
                <Text style={sh.mlMetaText}>
                  {"Saves ~"}
                  {Math.round(result.mlRec.impact_kg_co2_year)}
                  {" kg CO\u2082/yr"}
                </Text>
              </View>
              <View style={[sh.mlMetaChip, { backgroundColor: "#E8F5E9" }]}>
                <Text style={[sh.mlMetaText, { color: "#2E7D32" }]}>
                  Feasibility: {result.mlRec.feasibility_score}%
                </Text>
              </View>
            </View>
          </View>
        )}

        <TouchableOpacity
          style={sh.btn}
          onPress={onDismiss}
          activeOpacity={0.85}
        >
          <Text style={sh.btnText}>{"Done ✓"}</Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
}

// main screen
const CustomHabitScreen = ({ navigation }) => {
  const [userType, setUserType] = useState("individual");

  // Smart log state
  const [nlpText, setNlpText] = useState("");
  const [nlpParsing, setNlpParsing] = useState(false);
  const [nlpResult, setNlpResult] = useState(null);
  const [nlpError, setNlpError] = useState("");

  // Shared
  const [loading, setLoading] = useState(false);
  const [successVisible, setSuccessVisible] = useState(false);
  const [successResult, setSuccessResult] = useState(null);

  // load user type on mount
  useEffect(() => {
    (async () => {
      const stored = await storage.getUserData("userType");
      const t = ["individual", "homeowner", "business"].includes(stored)
        ? stored
        : "individual";
      setUserType(t);
    })();
  }, []);

  const CATEGORIES =
    ALL_CATEGORY_DEFS[userType] ?? ALL_CATEGORY_DEFS.individual;
  const smartExamples =
    SMART_LOG_EXAMPLES[userType] ?? SMART_LOG_EXAMPLES.individual;

  // nlp / smart log parse
  const handleParseNlp = async () => {
    if (!nlpText.trim()) return;
    setNlpParsing(true);
    setNlpResult(null);
    setNlpError("");
    try {
      const res = await fetch(`${ML_URL}/api/ml/parse-habit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: nlpText.trim() }),
      });
      if (!res.ok) {
        setNlpError(
          "ML server returned an error. Make sure Flask is running on port 5000.",
        );
        return;
      }
      const data = await res.json();
      if (data.error) {
        setNlpError(data.error + " Try rephrasing your sentence.");
      } else {
        setNlpResult(data);
      }
    } catch {
      setNlpError(
        "Could not reach the ML server. Make sure Flask is running (python app.py).",
      );
    } finally {
      setNlpParsing(false);
    }
  };

  // gps helper
  const getGps = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return null;
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        accuracy: loc.coords.accuracy,
      };
    } catch {
      return null;
    }
  };

  // ml recommendation helper
  const fetchMlRec = async (backendType, activityValue, carbonAbs) => {
    try {
      const base = () => ({
        transport_mode: "none",
        meal_type: "none",
        transport_carbon: 0,
        food_carbon: 0,
        energy_carbon: 0,
        distance_km: 0,
      });
      let user_habits = [];
      if (backendType === "transport") {
        for (let i = 0; i < 4; i++)
          user_habits.push({
            ...base(),
            transport_mode: "car",
            transport_carbon: 12,
            distance_km: 15,
          });
        user_habits.push({
          ...base(),
          transport_mode: activityValue,
          transport_carbon: carbonAbs * 8,
          distance_km: 10,
        });
      } else if (backendType === "food") {
        for (let i = 0; i < 5; i++)
          user_habits.push({
            ...base(),
            meal_type: activityValue,
            food_carbon: 16 + i,
          });
      } else if (backendType === "energy") {
        for (let i = 0; i < 5; i++)
          user_habits.push({ ...base(), energy_carbon: 22 + i });
      } else {
        for (let i = 0; i < 5; i++)
          user_habits.push({
            ...base(),
            transport_carbon: 5,
            food_carbon: 5,
            energy_carbon: 5,
          });
      }
      const mlRes = await fetch(`${ML_URL}/api/ml/recommendations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_habits }),
      });
      if (!mlRes.ok) return null;
      const mlData = await mlRes.json();
      if (!mlData.recommendations?.length) return null;
      const match = mlData.recommendations.find(
        (r) => r.category === backendType,
      );
      return match || mlData.recommendations[0];
    } catch {
      return null;
    }
  };

  // core log helper
  const doLog = async (payload) => {
    const gpsData = await getGps();
    if (gpsData) payload.gps_data = gpsData;
    const response = await api.post("/habits/log", payload);
    const body = response.data;
    const inner = body?.data ?? body;
    const habit = inner?.habit ?? inner;
    const tokens =
      inner?.tokens_earned ?? body?.tokens_earned ?? habit?.tokens_earned ?? 0;
    const rawCarbon = parseFloat(
      habit?.carbon_impact ?? habit?.carbon_saved ?? inner?.carbon_impact ?? 0,
    );
    const carbon = Math.abs(rawCarbon);
    const isGreen = rawCarbon < 0;
    return { tokens, carbon, isGreen };
  };

  // smart log submit
  const handleNlpSubmit = async () => {
    if (!nlpResult) return;
    try {
      setLoading(true);
      const payload = { type: nlpResult.type, activity: nlpResult.activity };
      if (nlpResult.distance_km) payload.distance_km = nlpResult.distance_km;
      if (nlpResult.quantity_kg) payload.quantity_kg = nlpResult.quantity_kg;
      if (nlpResult.duration_hours)
        payload.duration_hours = nlpResult.duration_hours;

      const result = await doLog(payload);
      const mlRec = await fetchMlRec(
        nlpResult.type,
        nlpResult.activity,
        result.carbon,
      );

      setSuccessResult({ ...result, mlRec });
      setSuccessVisible(true);
      setNlpText("");
      setNlpResult(null);
    } catch (error) {
      if (error.response?.status === 409) {
        Alert.alert(
          "Already Logged",
          error.response?.data?.message ??
            "Already logged this activity today.",
        );
        return;
      }
      Alert.alert(
        "Couldn't log habit",
        error.response?.data?.message ||
          error.response?.data?.error ||
          "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDismissSuccess = () => {
    setSuccessVisible(false);
    navigation.goBack();
  };

  // find activity for display
  const nlpActivity = nlpResult
    ? (ALL_ACTIVITIES[nlpResult.type] || []).find(
        (a) => a.value === nlpResult.activity,
      )
    : null;

  const userTypeLabel =
    { individual: "Individual", homeowner: "Homeowner", business: "Business" }[
      userType
    ] ?? "";

  return (
    <SafeAreaView style={s.container} edges={["top"]}>
      {loading && (
        <View style={s.loadingOverlay}>
          <ActivityIndicator size="large" color="#2E7D32" />
        </View>
      )}

      {/* HEADER */}
      <View style={s.header}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Text style={s.backArrow}>{"\u2190"}</Text>
        </TouchableOpacity>
        <View style={s.headerCenter}>
          <Text style={s.headerTitle}>{"✨ Smart Log"}</Text>
          <Text style={s.headerSub}>
            {userTypeLabel} {"\u00B7"} AI-Powered Habit Logging
          </Text>
        </View>
        <View style={{ width: rs(40) }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: rs(60) }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Hero section */}
          <View style={s.heroCard}>
            <Text style={s.heroIcon}>{"🧠"}</Text>
            <Text style={s.heroTitle}>Describe your activity</Text>
            <Text style={s.heroSub}>
              Type what you did in plain English and our ML model will detect
              the category, activity and quantity automatically.
            </Text>
          </View>

          {/* Example phrases */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Try saying...</Text>
            <View style={s.examplesGrid}>
              {smartExamples.map((ex, i) => {
                const icons = ["💬", "🔥", "🌟", "💡"];
                return (
                  <TouchableOpacity
                    key={i}
                    style={s.exampleChip}
                    onPress={() => {
                      setNlpText(ex);
                      setNlpResult(null);
                      setNlpError("");
                    }}
                    activeOpacity={0.75}
                  >
                    <Text style={s.exampleIcon}>{icons[i % 4]}</Text>
                    <Text style={s.exampleText}>{ex}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Text input */}
          <View style={s.section}>
            <View style={s.inputCard}>
              <TextInput
                style={s.nlpInput}
                value={nlpText}
                onChangeText={(t) => {
                  setNlpText(t);
                  setNlpResult(null);
                  setNlpError("");
                }}
                placeholder={
                  userType === "business"
                    ? "e.g. The company van drove 80 km for deliveries..."
                    : userType === "homeowner"
                      ? "e.g. Ran AC at 24\u00B0C for 7 hours today..."
                      : "e.g. I cycled to university today, about 6 km..."
                }
                placeholderTextColor="#BDBDBD"
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
              <TouchableOpacity
                style={[
                  s.analyseBtn,
                  (!nlpText.trim() || nlpParsing) && s.analyseBtnDisabled,
                ]}
                onPress={handleParseNlp}
                disabled={!nlpText.trim() || nlpParsing}
                activeOpacity={0.85}
              >
                {nlpParsing ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={s.analyseBtnText}>{" Analyse with AI"}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Error */}
          {nlpError !== "" && (
            <View style={s.errorBox}>
              <Text style={s.errorText}>
                {"⚠️ "}
                {nlpError}
              </Text>
            </View>
          )}

          {/* NLP result card */}
          {nlpResult && !nlpError && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>Detected Habit</Text>
              <View style={s.resultCard}>
                <View style={s.resultTop}>
                  <View style={s.resultIconWrap}>
                    <Text style={s.resultIcon}>
                      {nlpActivity?.icon ?? "🌿"}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.resultActivity}>
                      {nlpActivity?.label ?? nlpResult.activity}
                    </Text>
                    <Text style={s.resultSummary}>{nlpResult.summary}</Text>
                  </View>
                  <View
                    style={[
                      s.confidenceBadge,
                      {
                        backgroundColor:
                          nlpResult.confidence === "high"
                            ? "#E8F5E9"
                            : nlpResult.confidence === "medium"
                              ? "#FFF9C4"
                              : "#FFCCBC",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        s.confidenceText,
                        {
                          color:
                            nlpResult.confidence === "high"
                              ? "#2E7D32"
                              : nlpResult.confidence === "medium"
                                ? "#F57F17"
                                : "#BF360C",
                        },
                      ]}
                    >
                      {nlpResult.confidence === "high"
                        ? "\u2713 High"
                        : nlpResult.confidence === "medium"
                          ? "~ Medium"
                          : "! Low"}
                    </Text>
                  </View>
                </View>

                {/* Detected values */}
                <View style={s.valRow}>
                  <View style={s.valChip}>
                    <Text style={s.valLabel}>Category</Text>
                    <Text style={s.valValue}>
                      {CATEGORIES.find(
                        (c) =>
                          c.key === nlpResult.type ||
                          c.backendType === nlpResult.type,
                      )?.icon ?? ""}{" "}
                      {nlpResult.type}
                    </Text>
                  </View>
                  {nlpResult.distance_km != null && (
                    <View style={s.valChip}>
                      <Text style={s.valLabel}>Distance</Text>
                      <Text style={s.valValue}>{nlpResult.distance_km} km</Text>
                    </View>
                  )}
                  {nlpResult.quantity_kg != null && (
                    <View style={s.valChip}>
                      <Text style={s.valLabel}>Quantity</Text>
                      <Text style={s.valValue}>{nlpResult.quantity_kg} kg</Text>
                    </View>
                  )}
                  {nlpResult.duration_hours != null && (
                    <View style={s.valChip}>
                      <Text style={s.valLabel}>Duration</Text>
                      <Text style={s.valValue}>
                        {nlpResult.duration_hours} hrs
                      </Text>
                    </View>
                  )}
                </View>

                {/* Log button */}
                <TouchableOpacity
                  style={s.submitBtn}
                  onPress={handleNlpSubmit}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  <Text style={s.submitText}>{"Log This Habit "}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={s.retryBtn}
                  onPress={() => {
                    setNlpResult(null);
                    setNlpText("");
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={s.retryText}>Not right? Try again</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* How it works, shown when no result yet */}
          {!nlpResult && !nlpError && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>How it works</Text>
              <View style={s.stepsCard}>
                {[
                  {
                    step: "1",
                    icon: "📝",
                    title: "Describe",
                    desc: "Write what you did naturally",
                  },
                  {
                    step: "2",
                    icon: "🤖",
                    title: "AI Parses",
                    desc: "ML detects type, quantity & impact",
                  },
                  {
                    step: "3",
                    icon: "✅",
                    title: "Confirm & Log",
                    desc: "Review the result and tap to log",
                  },
                ].map((item, i) => (
                  <View key={i} style={s.stepRow}>
                    <View style={s.stepNum}>
                      <Text style={s.stepNumText}>{item.step}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.stepTitle}>
                        {item.icon} {item.title}
                      </Text>
                      <Text style={s.stepDesc}>{item.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Tip */}
              <View style={s.tipBox}>
                <Text style={s.tipIcon}>{"💡"}</Text>
                <Text style={s.tipText}>
                  {
                    'Works best with specific numbers e.g. "8 km", "0.3 kg", "4 hours"'
                  }
                </Text>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <SuccessSheet
        visible={successVisible}
        result={successResult}
        onDismiss={handleDismissSuccess}
      />
    </SafeAreaView>
  );
};

// styles
const s = StyleSheet.create({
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
    alignItems: "center",
    paddingHorizontal: rs(16),
    paddingTop: rs(14),
    paddingBottom: rs(14),
    backgroundColor: "#FFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  backBtn: {
    width: rs(40),
    height: rs(40),
    borderRadius: rs(20),
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  backArrow: { fontSize: rs(18), color: "#333", fontWeight: "600" },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTitle: { fontSize: rs(16), fontWeight: "800", color: "#1B1B1B" },
  headerSub: { fontSize: rs(11), color: "#9E9E9E", marginTop: rs(2) },

  heroCard: {
    marginHorizontal: rs(16),
    marginTop: rs(16),
    backgroundColor: "#EDE7F6",
    borderRadius: rs(20),
    padding: rs(20),
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#D1C4E9",
  },
  heroIcon: { fontSize: rs(36), marginBottom: rs(8) },
  heroTitle: {
    fontSize: rs(17),
    fontWeight: "800",
    color: "#4A148C",
    marginBottom: rs(6),
  },
  heroSub: {
    fontSize: rs(13),
    color: "#6A1B9A",
    textAlign: "center",
    lineHeight: rs(20),
  },

  section: { paddingHorizontal: rs(16), paddingTop: rs(20) },
  sectionTitle: {
    fontSize: rs(12),
    fontWeight: "700",
    color: "#9E9E9E",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: rs(12),
  },

  examplesGrid: { gap: rs(8) },
  exampleChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: rs(14),
    paddingHorizontal: rs(14),
    paddingVertical: rs(12),
    borderWidth: 1,
    borderColor: "#E0E0E0",
    gap: rs(10),
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  exampleIcon: { fontSize: rs(16) },
  exampleText: { fontSize: rs(13), color: "#555", flex: 1 },

  inputCard: {
    backgroundColor: "#FFF",
    borderRadius: rs(18),
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  nlpInput: {
    padding: rs(16),
    fontSize: rs(14),
    color: "#333",
    minHeight: rs(90),
    lineHeight: rs(22),
  },
  analyseBtn: {
    backgroundColor: "#1565C0",
    marginHorizontal: rs(12),
    marginBottom: rs(12),
    borderRadius: rs(14),
    paddingVertical: rs(14),
    alignItems: "center",
    elevation: 3,
    shadowColor: "#1565C0",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  analyseBtnDisabled: {
    backgroundColor: "#BDBDBD",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    elevation: 1,
  },
  analyseBtnText: { fontSize: rs(15), fontWeight: "700", color: "#FFF" },

  errorBox: {
    marginHorizontal: rs(16),
    marginTop: rs(8),
    backgroundColor: "#FFCCBC",
    borderRadius: rs(14),
    padding: rs(14),
    borderWidth: 1,
    borderColor: "#FFAB91",
  },
  errorText: {
    fontSize: rs(13),
    fontWeight: "700",
    color: "#BF360C",
    lineHeight: rs(20),
  },

  resultCard: {
    backgroundColor: "#FFF",
    borderRadius: rs(18),
    padding: rs(16),
    borderWidth: 1.5,
    borderColor: "#C8E6C9",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
  },
  resultTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(12),
    marginBottom: rs(16),
  },
  resultIconWrap: {
    width: rs(48),
    height: rs(48),
    borderRadius: rs(14),
    backgroundColor: "#E8F5E9",
    alignItems: "center",
    justifyContent: "center",
  },
  resultIcon: { fontSize: rs(26) },
  resultActivity: { fontSize: rs(15), fontWeight: "800", color: "#1B1B1B" },
  resultSummary: {
    fontSize: rs(12),
    color: "#757575",
    marginTop: rs(2),
    lineHeight: rs(17),
  },
  confidenceBadge: {
    borderRadius: rs(10),
    paddingHorizontal: rs(10),
    paddingVertical: rs(5),
    flexShrink: 0,
  },
  confidenceText: { fontSize: rs(11), fontWeight: "700" },

  valRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: rs(8),
    marginBottom: rs(16),
  },
  valChip: {
    backgroundColor: "#F5F5F5",
    borderRadius: rs(10),
    paddingHorizontal: rs(12),
    paddingVertical: rs(8),
  },
  valLabel: {
    fontSize: rs(9),
    color: "#9E9E9E",
    fontWeight: "600",
    textTransform: "uppercase",
  },
  valValue: {
    fontSize: rs(13),
    fontWeight: "800",
    color: "#1B1B1B",
    marginTop: rs(2),
  },

  submitBtn: {
    backgroundColor: "#1B5E20",
    borderRadius: rs(16),
    paddingVertical: rs(16),
    alignItems: "center",
    elevation: 4,
    shadowColor: "#1B5E20",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  submitText: { fontSize: rs(15), fontWeight: "800", color: "#FFF" },

  retryBtn: { alignItems: "center", paddingVertical: rs(12) },
  retryText: { fontSize: rs(13), color: "#9E9E9E", fontWeight: "600" },

  stepsCard: {
    backgroundColor: "#FFF",
    borderRadius: rs(18),
    padding: rs(16),
    gap: rs(16),
    borderWidth: 1,
    borderColor: "#E0E0E0",
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  stepRow: { flexDirection: "row", alignItems: "center", gap: rs(14) },
  stepNum: {
    width: rs(32),
    height: rs(32),
    borderRadius: rs(16),
    backgroundColor: "#E8F5E9",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: { fontSize: rs(14), fontWeight: "800", color: "#2E7D32" },
  stepTitle: { fontSize: rs(14), fontWeight: "700", color: "#1B1B1B" },
  stepDesc: { fontSize: rs(12), color: "#9E9E9E", marginTop: rs(2) },

  tipBox: {
    flexDirection: "row",
    marginTop: rs(14),
    backgroundColor: "#FFF8E1",
    borderRadius: rs(14),
    padding: rs(14),
    gap: rs(10),
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#FFE082",
  },
  tipIcon: { fontSize: rs(18) },
  tipText: {
    fontSize: rs(12),
    color: "#F57F17",
    fontWeight: "600",
    flex: 1,
    lineHeight: rs(18),
  },
});

// success sheet styles
const sh = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.48)",
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#FFF",
    borderTopLeftRadius: rs(28),
    borderTopRightRadius: rs(28),
    paddingHorizontal: rs(20),
    paddingBottom: rs(40),
    paddingTop: rs(12),
    elevation: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
  },
  handle: {
    width: rs(40),
    height: rs(4),
    borderRadius: rs(2),
    backgroundColor: "#E0E0E0",
    alignSelf: "center",
    marginBottom: rs(24),
  },
  title: {
    fontSize: rs(22),
    fontWeight: "800",
    color: "#1B1B1B",
    textAlign: "center",
    marginBottom: rs(6),
  },
  sub: {
    fontSize: rs(13),
    color: "#9E9E9E",
    textAlign: "center",
    marginBottom: rs(24),
  },
  chips: { flexDirection: "row", gap: rs(12), marginBottom: rs(20) },
  chip: {
    flex: 1,
    borderRadius: rs(16),
    padding: rs(16),
    alignItems: "center",
  },
  chipIcon: { fontSize: rs(22), marginBottom: rs(4) },
  chipVal: { fontSize: rs(20), fontWeight: "800", marginBottom: rs(2) },
  chipLbl: { fontSize: rs(11), color: "#9E9E9E", fontWeight: "600" },

  mlCard: {
    backgroundColor: "#F7FDF7",
    borderRadius: rs(18),
    padding: rs(16),
    marginBottom: rs(20),
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  mlHeader: { flexDirection: "row", marginBottom: rs(12) },
  mlBadge: {
    backgroundColor: "#1565C0",
    borderRadius: rs(8),
    paddingHorizontal: rs(9),
    paddingVertical: rs(4),
  },
  mlBadgeText: {
    fontSize: rs(10),
    fontWeight: "800",
    color: "#FFF",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  mlBody: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: rs(10),
    marginBottom: rs(12),
  },
  mlIcon: { fontSize: rs(24), flexShrink: 0 },
  mlTitle: {
    fontSize: rs(14),
    fontWeight: "800",
    color: "#1B1B1B",
    marginBottom: rs(4),
  },
  mlDesc: { fontSize: rs(12), color: "#555", lineHeight: rs(18) },
  mlMeta: { flexDirection: "row", gap: rs(8), flexWrap: "wrap" },
  mlMetaChip: {
    backgroundColor: "#E3F2FD",
    borderRadius: rs(10),
    paddingHorizontal: rs(10),
    paddingVertical: rs(4),
  },
  mlMetaText: { fontSize: rs(11), fontWeight: "700", color: "#1565C0" },

  btn: {
    backgroundColor: "#1B5E20",
    borderRadius: rs(16),
    paddingVertical: rs(16),
    alignItems: "center",
  },
  btnText: { fontSize: rs(15), fontWeight: "700", color: "#FFF" },
});

export default CustomHabitScreen;
