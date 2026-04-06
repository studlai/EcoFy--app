// ProfileScreen.js
// user profile tab with collapsible edit sections for name/email and password change
// loads profile from backend with offline fallback to cached data
// also has logout button and links to wallet/marketplace

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { authAPI } from "../services/api";
import api from "../services/api";
import storage from "../utils/storage";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";

export default function ProfileScreen({ navigation }) {
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  // controls which collapsible section is open (profile edit or password change)
  const [activeSection, setActiveSection] = useState(null);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const res = await authAPI.getProfile();
      const user = res.user || res;
      setUserData(user);
      setEditName(user.name || "");
      setEditEmail(user.email || "");
    } catch (error) {
      // fallback to cached data if network fails (offline support basically)
      const stored = await storage.getUserData("user");
      if (stored) {
        setUserData(stored);
        setEditName(stored.name || "");
        setEditEmail(stored.email || "");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert("Error", "Name cannot be empty");
      return;
    }
    if (!editEmail.includes("@")) {
      Alert.alert("Error", "Please enter a valid email");
      return;
    }
    setSaving(true);
    try {
      const res = await authAPI.updateProfile({
        name: editName.trim(),
        email: editEmail.trim().toLowerCase(),
      });
      const updated = res.user || res;
      setUserData(updated);
      // update local cache too so other screens see the new name/email
      await storage.setUserData("user", updated);
      setActiveSection(null);
      Alert.alert("Success", "Profile updated successfully!");
    } catch (error) {
      const msg = error.response?.data?.message || "Failed to update profile";
      Alert.alert("Error", msg);
    } finally {
      setSaving(false);
    }
  };

  // password change needs all 3 fields, backend verifies old password
  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmNewPassword) {
      Alert.alert("Error", "Please fill in all password fields");
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert("Error", "New password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      Alert.alert("Error", "New passwords do not match");
      return;
    }
    setSaving(true);
    try {
      await authAPI.updateProfile({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setActiveSection(null);
      Alert.alert("Success", "Password changed successfully!");
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        "Failed to change password. Check your current password.";
      Alert.alert("Error", msg);
    } finally {
      setSaving(false);
    }
  };

  // clear everything on logout so next user doesnt see old data
  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          delete api.defaults.headers.common["Authorization"];
          await storage.clearAll();
          navigation.replace("Login");
        },
      },
    ]);
  };

  // grab first letter of each word for the avatar circle
  const getInitials = (name) => {
    if (!name) return "?";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const cityData = userData?.city || "Not set";
  const dietData = userData?.dietary_preference || "Not set";

  if (loading) {
    return (
      <SafeAreaView style={s.container} edges={["top"]}>
        <View style={s.loadingView}>
          <ActivityIndicator size="large" color="#2E7D32" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.scrollContent}
      >
        {/* header with avatar */}
        <View style={s.headerBg}>
          <View style={s.headerTop}>
            <Text style={s.pageTitle}>Profile</Text>
          </View>
          <View style={s.avatarRow}>
            <View style={s.avatarCircle}>
              <Text style={s.avatarText}>{getInitials(userData?.name)}</Text>
            </View>
            <View style={s.headerInfo}>
              <Text style={s.headerName}>{userData?.name || "User"}</Text>
              <Text style={s.headerEmail}>{userData?.email || ""}</Text>
            </View>
          </View>
        </View>

        {/* account info */}
        <View style={s.card}>
          <Text style={s.cardTitle}>ACCOUNT INFO</Text>
          <View style={s.infoItem}>
            <Text style={s.infoLabel}>Full Name</Text>
            <Text style={s.infoValue}>{userData?.name || "Not set"}</Text>
          </View>
          <View style={s.divider} />
          <View style={s.infoItem}>
            <Text style={s.infoLabel}>Email</Text>
            <Text style={s.infoValue}>{userData?.email || "Not set"}</Text>
          </View>
          <View style={s.divider} />
          <View style={s.infoItem}>
            <Text style={s.infoLabel}>City</Text>
            <Text style={s.infoValue}>{cityData}</Text>
          </View>
          <View style={s.divider} />
          <View style={s.infoItem}>
            <Text style={s.infoLabel}>Diet</Text>
            <Text style={s.infoValue}>{dietData}</Text>
          </View>
        </View>

        {/* fair play info */}
        <View style={s.card}>
          <TouchableOpacity
            style={s.cardHeader}
            onPress={() =>
              setActiveSection(activeSection === "fairplay" ? null : "fairplay")
            }
            activeOpacity={0.8}
          >
            <Text style={s.cardTitle}>FAIR PLAY & FRAUD PROTECTION</Text>
            <Text style={s.chevron}>
              {activeSection === "fairplay" ? "-" : "+"}
            </Text>
          </TouchableOpacity>

          {activeSection === "fairplay" && (
            <View style={s.fairplayWrap}>
              <Text style={s.fairplayIntro}>
                EcoFy uses automated systems to keep challenges fair for everyone. Here is what the system monitors:
              </Text>
              {[
                {
                  icon: "⚡",
                  title: "Activity Rate",
                  desc: "Logging too many habits or completing too many challenges in a short window is flagged as unusual.",
                },
                {
                  icon: "📍",
                  title: "GPS Consistency",
                  desc: "Sudden location jumps that are physically impossible (e.g. 100+ km in under an hour) are detected automatically.",
                },
                {
                  icon: "📸",
                  title: "Duplicate Photos",
                  desc: "Submitting the same photo for multiple challenges triggers a review.",
                },
                {
                  icon: "📱",
                  title: "Multiple Accounts",
                  desc: "Running more than one account from the same device is not allowed and will result in suspension.",
                },
                {
                  icon: "🌙",
                  title: "Unusual Timing",
                  desc: "A high volume of activity logged between 2–5 AM is treated as suspicious.",
                },
              ].map((item, idx) => (
                <View key={idx} style={s.fairplayItem}>
                  <Text style={s.fairplayIcon}>{item.icon}</Text>
                  <View style={s.fairplayTextWrap}>
                    <Text style={s.fairplayTitle}>{item.title}</Text>
                    <Text style={s.fairplayDesc}>{item.desc}</Text>
                  </View>
                </View>
              ))}
              <View style={s.fairplayNote}>
                <Text style={s.fairplayNoteText}>
                  Accounts flagged for suspicious activity may be temporarily restricted. If you believe this is a mistake, contact support.
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* edit profile */}
        <View style={s.card}>
          <TouchableOpacity
            style={s.cardHeader}
            onPress={() =>
              setActiveSection(activeSection === "profile" ? null : "profile")
            }
            activeOpacity={0.8}
          >
            <Text style={s.cardTitle}>EDIT PROFILE</Text>
            <Text style={s.chevron}>
              {activeSection === "profile" ? "-" : "+"}
            </Text>
          </TouchableOpacity>

          {activeSection === "profile" && (
            <View style={s.formWrap}>
              <Text style={s.fieldLabel}>Full Name</Text>
              <TextInput
                style={s.input}
                value={editName}
                onChangeText={setEditName}
                placeholder="Your full name"
                placeholderTextColor="#B0BEC5"
                autoCapitalize="words"
              />

              <Text style={s.fieldLabel}>Email Address</Text>
              <TextInput
                style={s.input}
                value={editEmail}
                onChangeText={setEditEmail}
                placeholder="your@email.com"
                placeholderTextColor="#B0BEC5"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <TouchableOpacity
                style={[s.saveBtn, saving && { opacity: 0.6 }]}
                onPress={handleSaveProfile}
                disabled={saving}
                activeOpacity={0.85}
              >
                {saving ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={s.saveBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* change password */}
        <View style={s.card}>
          <TouchableOpacity
            style={s.cardHeader}
            onPress={() =>
              setActiveSection(activeSection === "password" ? null : "password")
            }
            activeOpacity={0.8}
          >
            <Text style={s.cardTitle}>CHANGE PASSWORD</Text>
            <Text style={s.chevron}>
              {activeSection === "password" ? "-" : "+"}
            </Text>
          </TouchableOpacity>

          {activeSection === "password" && (
            <View style={s.formWrap}>
              <Text style={s.fieldLabel}>Current Password</Text>
              <View style={s.inputRow}>
                <TextInput
                  style={[s.input, { flex: 1, paddingRight: rs(44) }]}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder="Enter current password"
                  placeholderTextColor="#B0BEC5"
                  secureTextEntry={!showCurrentPw}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={s.eyeBtn}
                  onPress={() => setShowCurrentPw(!showCurrentPw)}
                >
                  <Text style={s.eyeText}>{showCurrentPw ? "Hide" : "Show"}</Text>
                </TouchableOpacity>
              </View>

              <Text style={s.fieldLabel}>New Password</Text>
              <View style={s.inputRow}>
                <TextInput
                  style={[s.input, { flex: 1, paddingRight: rs(44) }]}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Min 6 characters"
                  placeholderTextColor="#B0BEC5"
                  secureTextEntry={!showNewPw}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={s.eyeBtn}
                  onPress={() => setShowNewPw(!showNewPw)}
                >
                  <Text style={s.eyeText}>{showNewPw ? "Hide" : "Show"}</Text>
                </TouchableOpacity>
              </View>

              <Text style={s.fieldLabel}>Confirm New Password</Text>
              <View style={s.inputRow}>
                <TextInput
                  style={[s.input, { flex: 1, paddingRight: rs(44) }]}
                  value={confirmNewPassword}
                  onChangeText={setConfirmNewPassword}
                  placeholder="Re-enter new password"
                  placeholderTextColor="#B0BEC5"
                  secureTextEntry={!showConfirmPw}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={s.eyeBtn}
                  onPress={() => setShowConfirmPw(!showConfirmPw)}
                >
                  <Text style={s.eyeText}>{showConfirmPw ? "Hide" : "Show"}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[s.saveBtn, saving && { opacity: 0.6 }]}
                onPress={handleChangePassword}
                disabled={saving}
                activeOpacity={0.85}
              >
                {saving ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={s.saveBtnText}>Update Password</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* logout */}
        <TouchableOpacity
          style={s.logoutBtn}
          onPress={handleLogout}
          activeOpacity={0.85}
        >
          <Text style={s.logoutText}>Logout</Text>
        </TouchableOpacity>

        <View style={{ height: rs(32) }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F5F5" },
  loadingView: { flex: 1, justifyContent: "center", alignItems: "center" },
  scrollContent: { paddingBottom: rs(20) },

  /* Header */
  headerBg: {
    backgroundColor: "#1B5E20",
    paddingBottom: rs(24),
  },
  headerTop: {
    paddingHorizontal: rs(20),
    paddingTop: rs(14),
    paddingBottom: rs(16),
  },
  pageTitle: {
    fontSize: rs(20),
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: rs(20),
    gap: rs(14),
  },
  avatarCircle: {
    width: rs(60),
    height: rs(60),
    borderRadius: rs(30),
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.4)",
  },
  avatarText: {
    fontSize: rs(22),
    fontWeight: "800",
    color: "#1B5E20",
  },
  headerInfo: { flex: 1 },
  headerName: {
    fontSize: rs(18),
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: rs(2),
  },
  headerEmail: {
    fontSize: rs(12),
    color: "rgba(255,255,255,0.7)",
  },

  /* Card */
  card: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: rs(16),
    borderRadius: rs(14),
    marginBottom: rs(10),
    padding: rs(16),
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: rs(11),
    fontWeight: "700",
    color: "#9E9E9E",
    letterSpacing: 1,
  },
  chevron: {
    fontSize: rs(18),
    color: "#9E9E9E",
    fontWeight: "600",
  },

  /* Info items */
  infoItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: rs(10),
  },
  infoLabel: {
    fontSize: rs(13),
    color: "#757575",
    fontWeight: "500",
  },
  infoValue: {
    fontSize: rs(13),
    color: "#212121",
    fontWeight: "600",
    maxWidth: width * 0.5,
    textAlign: "right",
  },
  divider: {
    height: 1,
    backgroundColor: "#F0F0F0",
  },

  /* Form */
  formWrap: {
    marginTop: rs(14),
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingTop: rs(4),
  },
  fieldLabel: {
    fontSize: rs(12),
    fontWeight: "600",
    color: "#2E7D32",
    marginBottom: rs(6),
    marginTop: rs(12),
  },
  inputRow: {
    position: "relative",
    justifyContent: "center",
  },
  input: {
    backgroundColor: "#F5F5F5",
    borderRadius: rs(10),
    paddingVertical: rs(12),
    paddingHorizontal: rs(14),
    fontSize: rs(14),
    color: "#212121",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },
  eyeBtn: {
    position: "absolute",
    right: rs(12),
    padding: rs(4),
  },
  eyeText: {
    fontSize: rs(12),
    color: "#2E7D32",
    fontWeight: "600",
  },
  saveBtn: {
    backgroundColor: "#2E7D32",
    borderRadius: rs(10),
    paddingVertical: rs(13),
    alignItems: "center",
    marginTop: rs(16),
  },
  saveBtnText: {
    fontSize: rs(14),
    fontWeight: "700",
    color: "#FFFFFF",
  },

  /* Logout */
  logoutBtn: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    marginHorizontal: rs(16),
    borderRadius: rs(14),
    paddingVertical: rs(15),
    marginBottom: rs(8),
    borderWidth: 1.5,
    borderColor: "#FFCDD2",
    elevation: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  logoutText: {
    fontSize: rs(14),
    fontWeight: "700",
    color: "#E53935",
  },

  /* Fair play section */
  fairplayWrap: {
    marginTop: rs(12),
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingTop: rs(12),
  },
  fairplayIntro: {
    fontSize: rs(12),
    color: "#616161",
    lineHeight: rs(18),
    marginBottom: rs(12),
  },
  fairplayItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: rs(10),
    gap: rs(10),
  },
  fairplayIcon: {
    fontSize: rs(16),
    lineHeight: rs(20),
    marginTop: rs(1),
  },
  fairplayTextWrap: {
    flex: 1,
  },
  fairplayTitle: {
    fontSize: rs(13),
    fontWeight: "700",
    color: "#212121",
    marginBottom: rs(2),
  },
  fairplayDesc: {
    fontSize: rs(12),
    color: "#757575",
    lineHeight: rs(17),
  },
  fairplayNote: {
    backgroundColor: "#FFF8E1",
    borderRadius: rs(8),
    padding: rs(10),
    marginTop: rs(6),
    borderLeftWidth: 3,
    borderLeftColor: "#FFC107",
  },
  fairplayNoteText: {
    fontSize: rs(11),
    color: "#5D4037",
    lineHeight: rs(16),
  },
});
