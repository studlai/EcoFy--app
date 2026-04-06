// LocationPermissionScreen.js
// last onboarding step, asks for location permission
// location is used for gps tracking on the map, challenge verification, and fraud detection
// if the user denies permission they can still continue but some features wont work
// marks onboarding as complete so next app launch goes straight to main tabs

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import storage from "../utils/storage";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";

// benefits shown to convince user to allow location access
const BENEFITS = [
  "Verify your sustainable activities",
  "Unlock location-based challenges",
  "Track public transport usage",
  "Prevent fraud and ensure accuracy",
];

export default function LocationPermissionScreen({ navigation }) {
  const [isLoading, setIsLoading] = useState(false);

  // this is the last onboarding step, flag it so we dont show onboarding again
  const completeOnboarding = async () => {
    await storage.setUserData("onboardingComplete", "true");
    navigation.replace("Main");
  };

  const handleAllow = async () => {
    setIsLoading(true);
    try {
      // expo handles the native permission dialog for us
      const { status } = await Location.requestForegroundPermissionsAsync();
      // if they deny, still let them continue
      if (status !== "granted") {
        Alert.alert(
          "Permission Denied",
          "You can enable location in your device settings later.",
          [{ text: "Continue Anyway", onPress: completeOnboarding }],
        );
        return;
      }
      await completeOnboarding();
    } catch (error) {
      Alert.alert("Error", "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // confirm before skipping so they know what they'll miss out on
  const handleSkip = () => {
    Alert.alert(
      "Skip Location?",
      "Location helps verify activities and enables challenge tracking. You can enable it later in settings.",
      [
        { text: "Go Back", style: "cancel" },
        { text: "Skip", onPress: completeOnboarding },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* progress dots showing step 4 of 4 in onboarding */}
        <View style={styles.header}>
          <View style={styles.stepRow}>
            <View style={[styles.stepDot, styles.stepDotDone]} />
            <View style={[styles.stepLine, styles.stepLineDone]} />
            <View style={[styles.stepDot, styles.stepDotDone]} />
            <View style={[styles.stepLine, styles.stepLineDone]} />
            <View style={[styles.stepDot, styles.stepDotDone]} />
            <View style={[styles.stepLine, styles.stepLineDone]} />
            <View style={[styles.stepDot, styles.stepDotActive]} />
          </View>
          <Text style={styles.stepLabel}>Step 4 of 4. Almost done!</Text>
        </View>

        <View style={styles.heroSection}>
          <View style={styles.iconCircle}>
            <Text style={styles.iconEmoji}>📍</Text>
          </View>
          <Text style={styles.title}>Enable Location</Text>
          <Text style={styles.subtitle}>
            Allow EcoFy to use your location for the best experience
          </Text>
        </View>

        <View style={styles.benefitsCard}>
          <Text style={styles.benefitsTitle}>Why we need location</Text>
          {BENEFITS.map((b, i) => (
            <View
              key={i}
              style={[
                styles.benefitRow,
                i === BENEFITS.length - 1 && { marginBottom: 0 },
              ]}
            >
              <View style={styles.checkWrap}>
                <Text style={styles.checkIcon}>✓</Text>
              </View>
              <Text style={styles.benefitText}>{b}</Text>
            </View>
          ))}
        </View>

        <View style={styles.privacyRow}>
          <Text style={styles.privacyIcon}>🔒</Text>
          <Text style={styles.privacyText}>
            Your location is encrypted and only used for activity verification.
            Never shared with third parties.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.allowBtn, isLoading && styles.btnDisabled]}
          onPress={handleAllow}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          <Text style={styles.allowBtnText}>
            {isLoading ? "Please wait..." : "ALLOW LOCATION ACCESS"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.skipBtn} onPress={handleSkip}>
          <Text style={styles.skipBtnText}>Skip for now</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#2E7D32" },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: rs(20),
    paddingTop: rs(16),
    paddingBottom: rs(40),
  },
  header: { marginBottom: rs(24) },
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
  },
  heroSection: {
    alignItems: "center",
    marginBottom: rs(24),
  },
  iconCircle: {
    width: rs(88),
    height: rs(88),
    borderRadius: rs(44),
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: rs(16),
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)",
  },
  iconEmoji: { fontSize: rs(40) },
  title: {
    fontSize: rs(28),
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: rs(8),
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: rs(14),
    color: "rgba(255,255,255,0.75)",
    textAlign: "center",
    lineHeight: rs(21),
    maxWidth: width * 0.78,
  },
  benefitsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: rs(18),
    padding: rs(20),
    marginBottom: rs(14),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  benefitsTitle: {
    fontSize: rs(12),
    fontWeight: "700",
    color: "#2E7D32",
    letterSpacing: 0.8,
    marginBottom: rs(16),
    textTransform: "uppercase",
  },
  benefitRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: rs(14),
  },
  checkWrap: {
    width: rs(28),
    height: rs(28),
    borderRadius: rs(8),
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: rs(12),
  },
  checkIcon: { fontSize: rs(13), color: "#2E7D32", fontWeight: "700" },
  benefitText: {
    fontSize: rs(14),
    color: "#333333",
    flex: 1,
    lineHeight: rs(20),
  },
  privacyRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: rs(12),
    padding: rs(14),
    marginBottom: rs(24),
    gap: rs(10),
  },
  privacyIcon: { fontSize: rs(16) },
  privacyText: {
    flex: 1,
    fontSize: rs(12),
    color: "rgba(255,255,255,0.85)",
    lineHeight: rs(18),
  },
  allowBtn: {
    backgroundColor: "#FFFFFF",
    borderRadius: rs(14),
    paddingVertical: rs(16),
    alignItems: "center",
    marginBottom: rs(12),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  btnDisabled: { opacity: 0.6 },
  allowBtnText: {
    fontSize: rs(15),
    fontWeight: "700",
    color: "#2E7D32",
    letterSpacing: 1.5,
  },
  skipBtn: {
    alignItems: "center",
    paddingVertical: rs(12),
  },
  skipBtnText: {
    fontSize: rs(14),
    color: "rgba(255,255,255,0.65)",
    textDecorationLine: "underline",
  },
});
