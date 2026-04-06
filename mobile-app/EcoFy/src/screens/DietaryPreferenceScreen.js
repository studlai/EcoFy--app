// DietaryPreferenceScreen.js
// second onboarding step, user picks their diet type (vegan, vegetarian, omnivore, etc)
// each option shows its relative carbon impact so users understand the difference
// syncs the preference to the backend for personalized recommendations

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import storage from "../utils/storage";
import { authAPI } from "../services/api";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";

// diet options with their carbon impact labels
const DIETARY_PREFERENCES = [
  {
    id: 1,
    name: "Vegan",
    emoji: "🥗",
    description: "Plant-based diet only",
    carbonImpact: "Lowest carbon footprint",
    impactColor: "#2E7D32",
  },
  {
    id: 2,
    name: "Vegetarian",
    emoji: "🥕",
    description: "No meat, includes dairy",
    carbonImpact: "Low carbon footprint",
    impactColor: "#388E3C",
  },
  {
    id: 3,
    name: "Pescatarian",
    emoji: "🐟",
    description: "Vegetarian + fish",
    carbonImpact: "Moderate carbon footprint",
    impactColor: "#F9A825",
  },
  {
    id: 4,
    name: "Meat Eater",
    emoji: "🍗",
    description: "Includes all foods",
    carbonImpact: "Higher carbon footprint",
    impactColor: "#E53935",
  },
];

export default function DietaryPreferenceScreen({ navigation }) {
  const [selectedDiet, setSelectedDiet] = useState(null);

  const handleContinue = async () => {
    if (selectedDiet) {
      await storage.setUserData("dietaryPreference", selectedDiet);

      // Sync dietary preference to backend
      try {
        await authAPI.updateProfile({ dietary_preference: selectedDiet.name });
      } catch (e) {
        console.warn("Could not sync diet to backend:", e.message);
      }

      navigation.navigate("UserType");
    }
  };

  const handleSkip = async () => {
    await storage.setUserData("dietaryPreference", { name: "Not specified" });
    navigation.navigate("UserType");
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />

      <View style={styles.header}>
        <View style={styles.stepRow}>
          <View style={[styles.stepDot, styles.stepDotDone]} />
          <View style={[styles.stepLine, styles.stepLineDone]} />
          <View style={[styles.stepDot, styles.stepDotActive]} />
          <View style={styles.stepLine} />
          <View style={styles.stepDot} />
          <View style={styles.stepLine} />
          <View style={styles.stepDot} />
        </View>
        <Text style={styles.stepLabel}>Step 2 of 4</Text>
        <Text style={styles.title}>What's your diet?</Text>
        <Text style={styles.subtitle}>
          Helps calculate your footprint accurately
        </Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {DIETARY_PREFERENCES.map((diet) => {
          const isSelected = selectedDiet?.id === diet.id;
          return (
            <TouchableOpacity
              key={diet.id}
              style={[styles.card, isSelected && styles.cardSelected]}
              onPress={() => setSelectedDiet(diet)}
              activeOpacity={0.8}
            >
              <View
                style={[styles.iconWrap, isSelected && styles.iconWrapSelected]}
              >
                <Text style={styles.emoji}>{diet.emoji}</Text>
              </View>
              <View style={styles.info}>
                <Text style={[styles.name, isSelected && styles.nameSelected]}>
                  {diet.name}
                </Text>
                <Text style={[styles.desc, isSelected && styles.descSelected]}>
                  {diet.description}
                </Text>
                <View style={styles.impactRow}>
                  <View
                    style={[
                      styles.impactDot,
                      { backgroundColor: diet.impactColor },
                    ]}
                  />
                  <Text
                    style={[styles.impactText, { color: diet.impactColor }]}
                  >
                    {diet.carbonImpact}
                  </Text>
                </View>
              </View>
              <View style={[styles.radio, isSelected && styles.radioSelected]}>
                {isSelected && <View style={styles.radioDot} />}
              </View>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity style={styles.skipBtn} onPress={handleSkip}>
          <Text style={styles.skipText}>Skip for now</Text>
        </TouchableOpacity>
        <View style={{ height: rs(20) }} />
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.continueBtn,
            !selectedDiet && styles.continueBtnDisabled,
          ]}
          onPress={handleContinue}
          disabled={!selectedDiet}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.continueBtnText,
              !selectedDiet && styles.continueBtnTextDisabled,
            ]}
          >
            CONTINUE
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#2E7D32" },
  header: {
    paddingTop: rs(12),
    paddingHorizontal: rs(24),
    paddingBottom: rs(16),
  },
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
  subtitle: { fontSize: rs(14), color: "rgba(255,255,255,0.7)" },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: rs(16), paddingTop: rs(8) },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: rs(16),
    padding: rs(14),
    marginBottom: rs(10),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  cardSelected: {
    backgroundColor: "#E8F5E9",
    borderWidth: 2,
    borderColor: "#2E7D32",
  },
  iconWrap: {
    width: rs(50),
    height: rs(50),
    borderRadius: rs(14),
    backgroundColor: "#F1F8E9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: rs(14),
  },
  iconWrapSelected: { backgroundColor: "#C8E6C9" },
  emoji: { fontSize: rs(26) },
  info: { flex: 1 },
  name: {
    fontSize: rs(16),
    fontWeight: "700",
    color: "#212121",
    marginBottom: rs(2),
  },
  nameSelected: { color: "#1B5E20" },
  desc: { fontSize: rs(12), color: "#9E9E9E", marginBottom: rs(5) },
  descSelected: { color: "#4CAF50" },
  impactRow: { flexDirection: "row", alignItems: "center", gap: rs(5) },
  impactDot: { width: rs(6), height: rs(6), borderRadius: rs(3) },
  impactText: { fontSize: rs(11), fontWeight: "600" },
  radio: {
    width: rs(22),
    height: rs(22),
    borderRadius: rs(11),
    borderWidth: 2,
    borderColor: "#BDBDBD",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: rs(8),
  },
  radioSelected: { borderColor: "#2E7D32" },
  radioDot: {
    width: rs(10),
    height: rs(10),
    borderRadius: rs(5),
    backgroundColor: "#2E7D32",
  },
  skipBtn: { alignItems: "center", paddingVertical: rs(16) },
  skipText: {
    fontSize: rs(14),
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
