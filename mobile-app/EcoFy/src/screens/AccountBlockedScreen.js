// AccountBlockedScreen.js
// shown when the admin has banned or suspended a users account
// displays the reason and suspension end date if applicable
// only option is to log out, which clears all stored auth data

import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { scale as rs } from "../utils/responsive";

export default function AccountBlockedScreen({ route, navigation }) {
  const {
    account_status = "suspended",
    message = "",
    suspended_until = null,
  } = route.params || {};

  const isBanned = account_status === "banned";

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // wipe stored auth so they cant access anything while blocked
  const handleLogout = async () => {
    await AsyncStorage.multiRemove(["authToken", "refreshToken", "userData", "onboardingComplete"]);
    navigation.reset({ index: 0, routes: [{ name: "Welcome" }] });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.icon}>{isBanned ? "\u26D4" : "\u23F8\uFE0F"}</Text>

        <Text style={styles.title}>
          {isBanned ? "Account Banned" : "Account Suspended"}
        </Text>

        <Text style={styles.message}>
          {message || (isBanned
            ? "Your account has been permanently banned due to violation of our terms of service."
            : "Your account has been temporarily suspended.")}
        </Text>

        {!isBanned && suspended_until && (
          <View style={styles.durationBox}>
            <Text style={styles.durationLabel}>Suspended until</Text>
            <Text style={styles.durationValue}>
              {formatDate(suspended_until)}
            </Text>
          </View>
        )}

        {isBanned && (
          <View style={[styles.durationBox, styles.bannedBox]}>
            <Text style={styles.bannedText}>
              This action is permanent. You will not be able to access your account.
            </Text>
          </View>
        )}

        <Text style={styles.contactText}>
          If you believe this is a mistake, please contact support at{" "}
          <Text style={styles.emailText}>support@ecofy.app</Text>
        </Text>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF5F5",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: rs(32),
  },
  icon: {
    fontSize: rs(72),
    marginBottom: rs(20),
  },
  title: {
    fontSize: rs(26),
    fontWeight: "800",
    color: "#C62828",
    marginBottom: rs(16),
    textAlign: "center",
  },
  message: {
    fontSize: rs(15),
    color: "#555",
    textAlign: "center",
    lineHeight: rs(22),
    marginBottom: rs(24),
  },
  durationBox: {
    backgroundColor: "#FFF3E0",
    borderRadius: rs(12),
    padding: rs(20),
    width: "100%",
    alignItems: "center",
    marginBottom: rs(24),
    borderWidth: 1,
    borderColor: "#FFB74D",
  },
  durationLabel: {
    fontSize: rs(13),
    color: "#E65100",
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: rs(8),
  },
  durationValue: {
    fontSize: rs(18),
    fontWeight: "700",
    color: "#BF360C",
  },
  bannedBox: {
    backgroundColor: "#FFEBEE",
    borderColor: "#EF5350",
  },
  bannedText: {
    fontSize: rs(14),
    color: "#C62828",
    textAlign: "center",
    fontWeight: "500",
  },
  contactText: {
    fontSize: rs(13),
    color: "#888",
    textAlign: "center",
    marginBottom: rs(32),
    lineHeight: rs(20),
  },
  emailText: {
    color: "#1976D2",
    fontWeight: "600",
  },
  logoutButton: {
    backgroundColor: "#C62828",
    paddingVertical: rs(14),
    paddingHorizontal: rs(48),
    borderRadius: rs(12),
  },
  logoutText: {
    color: "#FFF",
    fontSize: rs(16),
    fontWeight: "700",
  },
});
