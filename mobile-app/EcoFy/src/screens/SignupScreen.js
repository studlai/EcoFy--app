// SignupScreen.js
// registration form with name, email, password and confirm password
// validates inputs client side before hitting the api
// on success saves the token and sends the user through onboarding (city, diet, location)

import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from "react-native";
import { authAPI } from "../services/api";
import api from "../services/api";
import storage from "../utils/storage";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";

export default function SignupScreen({ navigation }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSignup = async () => {
    // validate everything client-side first to avoid unneccesary api calls
    if (!name || !email || !password || !confirmPassword) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }
    // not a full regex check but good enough for now
    if (!email.includes("@")) {
      Alert.alert("Error", "Please enter a valid email address");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Error", "Password must be at least 6 characters");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("Error", "Passwords do not match");
      return;
    }

    setIsLoading(true);
    try {
      const data = await authAPI.register({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        city: "Dubai", // defaults, user picks actual city in onboarding
        dietary_preference: "Not specified",
      });

      if (!data.token) {
        Alert.alert("Signup Error", "No token received from server.");
        return;
      }

      // save token right away so the onboarding screens can make authenticated requests
      await storage.setToken(data.token);
      await storage.setUserData("user", data.user);
      api.defaults.headers.common["Authorization"] = `Bearer ${data.token}`;
      // Mark onboarding as NOT complete so navigator routes new users through city/diet/location
      // (LocationPermissionScreen sets this to "true" at the end of onboarding)
      await storage.setUserData("onboardingComplete", "false");

      // send new users through onboarding flow: city -> diet -> location
      navigation.replace("CitySelection");
    } catch (error) {
      const status = error.response?.status;
      const serverMsg =
        error.response?.data?.message || error.response?.data?.error;

      // 409 = email already exists, give them option to go to login instead
      if (status === 409) {
        Alert.alert(
          "Email Already Registered",
          "An account with this email already exists.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Go to Login",
              onPress: () => navigation.navigate("Login"),
            },
          ],
        );
        return;
      }

      let msg = "Signup failed. Please try again.";
      if (serverMsg) msg = serverMsg;
      else if (error.message === "Network Error")
        msg =
          "Cannot connect to server. Make sure your backend is running and the API URL in api.js is correct.";

      Alert.alert("Signup Failed", msg, [{ text: "OK" }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topSection}>
            <Text style={styles.brandIcon}>🌍</Text>
            <Text style={styles.brandName}>Join EcoFy</Text>
            <Text style={styles.brandTagline}>Create your free account</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardHeading}>Your details</Text>
            <Text style={styles.cardSub}>Fill in the information below</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Full name</Text>
              <TextInput
                style={styles.input}
                placeholder="Your full name"
                placeholderTextColor="#A5D6A7"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Email address</Text>
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor="#A5D6A7"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Password</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={[styles.input, { paddingRight: rs(50) }]}
                  placeholder="Min 6 characters"
                  placeholderTextColor="#A5D6A7"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <Text style={styles.eyeIcon}>
                    {showPassword ? "🙈" : "👁️"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Confirm password</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={[styles.input, { paddingRight: rs(50) }]}
                  placeholder="Re-enter your password"
                  placeholderTextColor="#A5D6A7"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirm}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowConfirm(!showConfirm)}
                >
                  <Text style={styles.eyeIcon}>
                    {showConfirm ? "🙈" : "👁️"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.createBtn, isLoading && styles.btnDisabled]}
              onPress={handleSignup}
              disabled={isLoading}
              activeOpacity={0.85}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.createBtnText}>CREATE ACCOUNT</Text>
              )}
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate("Login")}>
                <Text style={styles.footerLink}>Login</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#2E7D32" },
  keyboardView: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: rs(20),
    paddingBottom: rs(40),
  },
  topSection: {
    alignItems: "center",
    paddingTop: rs(52),
    paddingBottom: rs(24),
  },
  brandIcon: { fontSize: rs(44), marginBottom: rs(6) },
  brandName: {
    fontSize: rs(26),
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.5,
    marginBottom: rs(4),
  },
  brandTagline: {
    fontSize: rs(13),
    color: "rgba(255,255,255,0.7)",
    letterSpacing: 0.5,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: rs(24),
    padding: rs(28),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  cardHeading: {
    fontSize: rs(22),
    fontWeight: "700",
    color: "#1B5E20",
    marginBottom: rs(4),
  },
  cardSub: { fontSize: rs(14), color: "#81C784", marginBottom: rs(20) },
  fieldGroup: { marginBottom: rs(14) },
  fieldLabel: {
    fontSize: rs(13),
    fontWeight: "600",
    color: "#2E7D32",
    marginBottom: rs(7),
    letterSpacing: 0.3,
  },
  inputWrap: { position: "relative", justifyContent: "center" },
  input: {
    backgroundColor: "#F1F8E9",
    borderRadius: rs(12),
    paddingVertical: rs(14),
    paddingHorizontal: rs(16),
    fontSize: rs(15),
    color: "#1B5E20",
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  eyeBtn: { position: "absolute", right: rs(14), padding: rs(4) },
  eyeIcon: { fontSize: rs(18) },
  createBtn: {
    backgroundColor: "#2E7D32",
    borderRadius: rs(14),
    paddingVertical: rs(16),
    alignItems: "center",
    marginTop: rs(8),
    marginBottom: rs(18),
    shadowColor: "#1B5E20",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  btnDisabled: { opacity: 0.6 },
  createBtnText: {
    fontSize: rs(15),
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 1.5,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  footerText: { fontSize: rs(13), color: "#81C784" },
  footerLink: { fontSize: rs(13), fontWeight: "700", color: "#2E7D32" },
});
