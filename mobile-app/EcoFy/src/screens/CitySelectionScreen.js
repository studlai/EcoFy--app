// CitySelectionScreen.js
// first onboarding step after signup, user picks their uae city
// saves the selection to both local storage and backend so it persists
// city is used for community features like city vs city carbon comparisons

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StatusBar,
} from "react-native";
import storage from "../utils/storage";
import api from "../services/api";
import { authAPI } from "../services/api";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";

// all 7 emirates with emoji icons
const UAE_CITIES = [
  { id: 1, name: "Dubai", emoji: "🏙️", population: "3.4M" },
  { id: 2, name: "Abu Dhabi", emoji: "🕌", population: "1.5M" },
  { id: 3, name: "Sharjah", emoji: "🛕", population: "1.7M" },
  { id: 4, name: "Ajman", emoji: "🏖️", population: "500K" },
  { id: 5, name: "Ras Al Khaimah", emoji: "⛰️", population: "350K" },
  { id: 6, name: "Fujairah", emoji: "🌊", population: "250K" },
  { id: 7, name: "Umm Al Quwain", emoji: "🏝️", population: "80K" },
];

export default function CitySelectionScreen({ navigation }) {
  const [selectedCity, setSelectedCity] = useState(null);

  const handleContinue = async () => {
    if (selectedCity) {
      await storage.setUserData("selectedCity", selectedCity);

      // Update city on the backend so it persists across logins
      try {
        await authAPI.updateProfile({ city: selectedCity.name });
      } catch (e) {
        console.warn("Could not sync city to backend:", e.message);
      }

      // Update stored user data so screens read the correct city immediately
      const storedUser = await storage.getUserData("user");
      if (storedUser) {
        storedUser.city = selectedCity.name;
        await storage.setUserData("user", storedUser);
      }

      navigation.navigate("DietaryPreference");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />

      <View style={styles.header}>
        <View style={styles.stepRow}>
          <View style={[styles.stepDot, styles.stepDotActive]} />
          <View style={styles.stepLine} />
          <View style={styles.stepDot} />
          <View style={styles.stepLine} />
          <View style={styles.stepDot} />
        </View>
        <Text style={styles.stepLabel}>Step 1 of 3</Text>
        <Text style={styles.title}>Where are you located?</Text>
        <Text style={styles.subtitle}>Select your UAE emirate</Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {UAE_CITIES.map((city) => {
          const isSelected = selectedCity?.id === city.id;
          return (
            <TouchableOpacity
              key={city.id}
              style={[styles.cityCard, isSelected && styles.cityCardSelected]}
              onPress={() => setSelectedCity(city)}
              activeOpacity={0.8}
            >
              <View
                style={[styles.iconWrap, isSelected && styles.iconWrapSelected]}
              >
                <Text style={styles.cityEmoji}>{city.emoji}</Text>
              </View>
              <View style={styles.cityInfo}>
                <Text
                  style={[
                    styles.cityName,
                    isSelected && styles.cityNameSelected,
                  ]}
                >
                  {city.name}
                </Text>
                <Text
                  style={[styles.cityPop, isSelected && styles.cityPopSelected]}
                >
                  {city.population} residents
                </Text>
              </View>
              <View style={[styles.radio, isSelected && styles.radioSelected]}>
                {isSelected && <View style={styles.radioDot} />}
              </View>
            </TouchableOpacity>
          );
        })}
        <View style={{ height: rs(20) }} />
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[
            styles.continueBtn,
            !selectedCity && styles.continueBtnDisabled,
          ]}
          onPress={handleContinue}
          disabled={!selectedCity}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.continueBtnText,
              !selectedCity && styles.continueBtnTextDisabled,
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
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: rs(10),
  },
  stepDot: {
    width: rs(10),
    height: rs(10),
    borderRadius: rs(5),
    backgroundColor: "rgba(255,255,255,0.3)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
  },
  stepDotActive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#FFFFFF",
  },
  stepLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.3)",
    marginHorizontal: rs(6),
  },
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
    fontSize: rs(14),
    color: "rgba(255,255,255,0.7)",
  },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: rs(16), paddingTop: rs(8) },
  cityCard: {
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
  cityCardSelected: {
    backgroundColor: "#E8F5E9",
    borderWidth: 2,
    borderColor: "#2E7D32",
  },
  iconWrap: {
    width: rs(46),
    height: rs(46),
    borderRadius: rs(12),
    backgroundColor: "#F1F8E9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: rs(14),
  },
  iconWrapSelected: { backgroundColor: "#C8E6C9" },
  cityEmoji: { fontSize: rs(24) },
  cityInfo: { flex: 1 },
  cityName: {
    fontSize: rs(16),
    fontWeight: "700",
    color: "#212121",
    marginBottom: rs(2),
  },
  cityNameSelected: { color: "#1B5E20" },
  cityPop: { fontSize: rs(12), color: "#9E9E9E" },
  cityPopSelected: { color: "#4CAF50" },
  radio: {
    width: rs(22),
    height: rs(22),
    borderRadius: rs(11),
    borderWidth: 2,
    borderColor: "#BDBDBD",
    justifyContent: "center",
    alignItems: "center",
  },
  radioSelected: { borderColor: "#2E7D32" },
  radioDot: {
    width: rs(10),
    height: rs(10),
    borderRadius: rs(5),
    backgroundColor: "#2E7D32",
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
