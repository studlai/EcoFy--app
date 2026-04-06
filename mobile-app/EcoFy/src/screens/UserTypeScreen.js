// UserTypeScreen.js
// onboarding step where user picks their role: individual, homeowner, or business
// this changes which habit categories and quick actions show up on the dashboard
// stored locally so the app adapts the ui to their context

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import storage from "../utils/storage";
import api from "../services/api";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";

// the 3 user roles with descriptions of what they track
const USER_TYPES = [
  {
    id: "individual",
    label: "Individual",
    emoji: "🧑",
    description: "Personal daily habits",
    detail:
      "Track transport, food, home energy & recycling for your own lifestyle.",
    accentColor: "#2E7D32",
    lightBg: "#E8F5E9",
    dotColor: "#2E7D32",
  },
  {
    id: "homeowner",
    label: "Homeowner",
    emoji: "🏠",
    description: "Household carbon footprint",
    detail: "Track home appliances, solar, water usage, and household energy.",
    accentColor: "#1565C0",
    lightBg: "#E3F2FD",
    dotColor: "#1565C0",
  },
  {
    id: "business",
    label: "Business",
    emoji: "🏢",
    description: "Company or office tracking",
    detail:
      "Track fleet transport, office energy consumption, and commercial waste.",
    accentColor: "#6A1B9A",
    lightBg: "#F3E5F5",
    dotColor: "#6A1B9A",
  },
];

export default function UserTypeScreen({ navigation }) {
  const [selected, setSelected] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleContinue = async () => {
    if (!selected) return;
    setIsLoading(true);
    try {
      // Save locally so DashboardScreen can read it without an extra API call
      await storage.setUserData("userType", selected.id);

      // Send to backend so the users.user_type column is updated
      try {
        await api.put("/auth/profile", { user_type: selected.id });
      } catch (apiErr) {
        // Non-fatal, we still have it in storage, can re-sync later
        console.warn("Could not sync user_type to backend:", apiErr.message);
      }

      navigation.navigate("LocationPermission");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkip = async () => {
    // Default to individual if skipped
    await storage.setUserData("userType", "individual");
    navigation.navigate("LocationPermission");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />

      {/* header / step progress */}
      <View style={styles.header}>
        <View style={styles.stepRow}>
          {/* 4 dots: CitySelection done, DietaryPreference done, UserType active, LocationPermission future */}
          <View style={[styles.stepDot, styles.stepDotDone]} />
          <View style={[styles.stepLine, styles.stepLineDone]} />
          <View style={[styles.stepDot, styles.stepDotDone]} />
          <View style={[styles.stepLine, styles.stepLineDone]} />
          <View style={[styles.stepDot, styles.stepDotActive]} />
          <View style={styles.stepLine} />
          <View style={styles.stepDot} />
        </View>
        <Text style={styles.stepLabel}>Step 3 of 4</Text>
        <Text style={styles.title}>I am logging as…</Text>
        <Text style={styles.subtitle}>
          We'll personalise your habit categories to match your situation
        </Text>
      </View>

      {/* type cards */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {USER_TYPES.map((type) => {
          const isSelected = selected?.id === type.id;
          return (
            <TouchableOpacity
              key={type.id}
              style={[
                styles.card,
                isSelected && {
                  borderColor: type.accentColor,
                  backgroundColor: type.lightBg,
                  borderWidth: 2,
                },
              ]}
              onPress={() => setSelected(type)}
              activeOpacity={0.8}
            >
              {/* Icon */}
              <View
                style={[
                  styles.iconWrap,
                  isSelected && {
                    backgroundColor: type.lightBg,
                    borderColor: type.accentColor,
                  },
                ]}
              >
                <Text style={styles.emoji}>{type.emoji}</Text>
              </View>

              {/* Text */}
              <View style={styles.info}>
                <Text
                  style={[
                    styles.cardLabel,
                    isSelected && { color: type.accentColor },
                  ]}
                >
                  {type.label}
                </Text>
                <Text
                  style={[
                    styles.cardDesc,
                    isSelected && { color: type.accentColor + "CC" },
                  ]}
                >
                  {type.description}
                </Text>
                <Text style={styles.cardDetail}>{type.detail}</Text>

                {/* Category preview chips */}
                <View style={styles.chips}>
                  {getCategoryChips(type.id).map((chip) => (
                    <View
                      key={chip}
                      style={[
                        styles.chip,
                        isSelected && {
                          backgroundColor: type.accentColor + "18",
                          borderColor: type.accentColor + "44",
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          isSelected && { color: type.accentColor },
                        ]}
                      >
                        {chip}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Radio */}
              <View
                style={[
                  styles.radio,
                  isSelected && { borderColor: type.accentColor },
                ]}
              >
                {isSelected && (
                  <View
                    style={[
                      styles.radioDot,
                      { backgroundColor: type.accentColor },
                    ]}
                  />
                )}
              </View>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity style={styles.skipBtn} onPress={handleSkip}>
          <Text style={styles.skipText}>Skip, use default (Individual)</Text>
        </TouchableOpacity>
        <View style={{ height: rs(20) }} />
      </ScrollView>

      {/* footer button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.continueBtn,
            (!selected || isLoading) && styles.continueBtnDisabled,
          ]}
          onPress={handleContinue}
          disabled={!selected || isLoading}
          activeOpacity={0.85}
        >
          {isLoading ? (
            <ActivityIndicator color="#2E7D32" />
          ) : (
            <Text
              style={[
                styles.continueBtnText,
                !selected && styles.continueBtnTextDisabled,
              ]}
            >
              CONTINUE
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// preview chips for each type card
function getCategoryChips(typeId) {
  switch (typeId) {
    case "individual":
      return ["🚗 Transport", "🍽️ Food", "⚡ Energy", "♻️ Waste"];
    case "homeowner":
      return ["⚡ Energy", "🏠 Appliances", "💧 Water", "☀️ Solar"];
    case "business":
      return ["🚛 Fleet", "🏢 Office Energy", "♻️ Waste"];
    default:
      return [];
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#2E7D32" },
  header: {
    paddingTop: rs(12),
    paddingHorizontal: rs(24),
    paddingBottom: rs(16),
  },

  // Step progress (same pattern as DietaryPreferenceScreen)
  stepRow: { flexDirection: "row", alignItems: "center", marginBottom: rs(10) },
  stepDot: {
    width: rs(10),
    height: rs(10),
    borderRadius: rs(5),
    backgroundColor: "rgba(255,255,255,0.3)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
  },
  stepDotDone: { backgroundColor: "#FFFFFF", borderColor: "#FFFFFF" },
  stepDotActive: { backgroundColor: "#FFFFFF", borderColor: "#FFFFFF" },
  stepLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.3)",
    marginHorizontal: rs(6),
  },
  stepLineDone: { backgroundColor: "#FFFFFF" },

  stepLabel: {
    fontSize: rs(12),
    color: "rgba(255,255,255,0.75)",
    fontWeight: "600",
    letterSpacing: 0.5,
    marginBottom: rs(8),
  },
  title: {
    fontSize: rs(26),
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: rs(4),
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: rs(13),
    color: "rgba(255,255,255,0.7)",
    lineHeight: rs(19),
  },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: rs(16), paddingTop: rs(8) },

  // Card
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FFFFFF",
    borderRadius: rs(18),
    padding: rs(16),
    marginBottom: rs(12),
    borderWidth: 2,
    borderColor: "transparent",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },

  iconWrap: {
    width: rs(54),
    height: rs(54),
    borderRadius: rs(16),
    backgroundColor: "#F1F8E9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: rs(14),
    borderWidth: 1.5,
    borderColor: "transparent",
    flexShrink: 0,
  },
  emoji: { fontSize: rs(28) },

  info: { flex: 1 },
  cardLabel: {
    fontSize: rs(17),
    fontWeight: "800",
    color: "#212121",
    marginBottom: rs(2),
  },
  cardDesc: {
    fontSize: rs(12),
    color: "#9E9E9E",
    marginBottom: rs(6),
    fontWeight: "600",
  },
  cardDetail: {
    fontSize: rs(12),
    color: "#757575",
    lineHeight: rs(17),
    marginBottom: rs(10),
  },

  // Category chips preview
  chips: { flexDirection: "row", flexWrap: "wrap", gap: rs(5) },
  chip: {
    borderRadius: rs(10),
    paddingHorizontal: rs(8),
    paddingVertical: rs(3),
    backgroundColor: "#F5F5F5",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  chipText: { fontSize: rs(10), fontWeight: "600", color: "#616161" },

  // Radio button
  radio: {
    width: rs(22),
    height: rs(22),
    borderRadius: rs(11),
    borderWidth: 2,
    borderColor: "#BDBDBD",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: rs(8),
    flexShrink: 0,
    marginTop: rs(2),
  },
  radioDot: { width: rs(10), height: rs(10), borderRadius: rs(5) },

  skipBtn: { alignItems: "center", paddingVertical: rs(16) },
  skipText: {
    fontSize: rs(13),
    color: "rgba(255,255,255,0.6)",
    textDecorationLine: "underline",
  },

  footer: {
    padding: rs(16),
    paddingBottom: rs(30),
    backgroundColor: "#2E7D32",
  },
  continueBtn: {
    backgroundColor: "#FFFFFF",
    borderRadius: rs(14),
    paddingVertical: rs(16),
    alignItems: "center",
  },
  continueBtnDisabled: { backgroundColor: "rgba(255,255,255,0.3)" },
  continueBtnText: {
    fontSize: rs(15),
    fontWeight: "700",
    color: "#2E7D32",
    letterSpacing: 1.5,
  },
  continueBtnTextDisabled: { color: "rgba(255,255,255,0.5)" },
});
