// LoginScreen.js
// email + password login form
// saves the jwt token to async storage on success and redirects to main tabs
// handles banned/suspended accounts by redirecting to the blocked screen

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

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    // basic check before we even hit the server
    if (!email || !password) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }

    setIsLoading(true);
    try {
      const data = await authAPI.login({
        email: email.trim().toLowerCase(), // lowercase so "User@Gmail.com" matches stored email
        password,
      });

      if (!data.token) {
        Alert.alert("Login Error", "No token received from server.");
        return;
      }

      // persist token + user so they stay logged in after closing the app
      await storage.setToken(data.token);
      await storage.setUserData("user", data.user);
      // set the auth header for all future api calls
      api.defaults.headers.common["Authorization"] = `Bearer ${data.token}`;
      navigation.replace("Main");
    } catch (error) {
      const status = error.response?.status;
      const data = error.response?.data;
      const serverMsg = data?.message || data?.error;

      // admin can ban or suspend users from the admin panel
      if (status === 403 && (data?.account_status === "banned" || data?.account_status === "suspended")) {
        navigation.replace("AccountBlocked", {
          account_status: data.account_status,
          message: data.message,
          suspended_until: data.suspended_until || null,
        });
        return;
      }

      // try to give the user a helpful error instead of generic "something went wrong"
      let msg = "Login failed. Please try again.";
      if (status === 401) msg = "Incorrect email or password.";
      else if (status === 404) msg = "No account found. Please sign up first.";
      else if (serverMsg) msg = serverMsg;
      else if (error.message === "Network Error")
        msg =
          "Cannot connect to server. Check that your backend is running and IP is correct.";

      Alert.alert("Login Failed", msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />

      <View style={styles.topSection}>
        <Text style={styles.brandIcon}>🌍</Text>
        <Text style={styles.brandName}>EcoFy</Text>
        <Text style={styles.brandTagline}>Track your carbon footprint</Text>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Text style={styles.cardHeading}>Welcome back</Text>
            <Text style={styles.cardSub}>Sign in to continue</Text>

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
                  placeholder="Enter your password"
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

            <TouchableOpacity
              style={[styles.loginBtn, isLoading && styles.btnDisabled]}
              onPress={handleLogin}
              disabled={isLoading}
              activeOpacity={0.85}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.loginBtnText}>LOGIN</Text>
              )}
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Don't have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate("Signup")}>
                <Text style={styles.footerLink}>Sign Up</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#2E7D32",
  },
  topSection: {
    alignItems: "center",
    paddingTop: rs(56),
    paddingBottom: rs(28),
  },
  brandIcon: {
    fontSize: rs(52),
    marginBottom: rs(6),
  },
  brandName: {
    fontSize: rs(32),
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
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: rs(20),
    paddingBottom: rs(32),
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
    fontSize: rs(24),
    fontWeight: "700",
    color: "#1B5E20",
    marginBottom: rs(4),
  },
  cardSub: {
    fontSize: rs(14),
    color: "#81C784",
    marginBottom: rs(24),
  },
  fieldGroup: {
    marginBottom: rs(16),
  },
  fieldLabel: {
    fontSize: rs(13),
    fontWeight: "600",
    color: "#2E7D32",
    marginBottom: rs(8),
    letterSpacing: 0.3,
  },
  inputWrap: {
    position: "relative",
    justifyContent: "center",
  },
  input: {
    backgroundColor: "#F1F8E9",
    borderRadius: rs(12),
    paddingVertical: rs(15),
    paddingHorizontal: rs(16),
    fontSize: rs(15),
    color: "#1B5E20",
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  eyeBtn: {
    position: "absolute",
    right: rs(14),
    padding: rs(4),
  },
  eyeIcon: {
    fontSize: rs(18),
  },
  loginBtn: {
    backgroundColor: "#2E7D32",
    borderRadius: rs(14),
    paddingVertical: rs(16),
    alignItems: "center",
    marginTop: rs(8),
    marginBottom: rs(20),
    shadowColor: "#1B5E20",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  loginBtnText: {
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
  footerText: {
    fontSize: rs(13),
    color: "#81C784",
  },
  footerLink: {
    fontSize: rs(13),
    fontWeight: "700",
    color: "#2E7D32",
  },
});
