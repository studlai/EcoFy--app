// TipSheet.js
// bottom sheet that slides up after logging a habit
// shows an eco tip for the activity, tokens earned, carbon saved, and the ml recommendation
// uses spring animation for a smooth slide up effect

import React, { useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Animated,
  Pressable,
} from "react-native";
import { scale as rs } from "../utils/responsive";

export default function TipSheet({
  visible,
  tip,
  mlRecommendation,
  logResult,
  onDismiss,
}) {
  const slideAnim = useRef(new Animated.Value(500)).current;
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
          toValue: 500,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  if (!tip || !logResult) return null;

  const rawCarbon = parseFloat(logResult.carbon);
  const carbonAbs = Math.abs(rawCarbon).toFixed(2);
  const isSaving = rawCarbon <= 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onDismiss}
    >
      <Animated.View style={[s.backdrop, { opacity: fadeAnim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} />
      </Animated.View>
      <Animated.View
        style={[s.sheet, { transform: [{ translateY: slideAnim }] }]}
      >
        <View style={s.handle} />
        <View style={s.celebRow}>
          <View>
            <Text style={s.celebTitle}>Nice work!</Text>
            <Text style={s.celebSub}>Your habit has been logged</Text>
          </View>
          <View style={s.iconBadge}>
            <Text style={{ fontSize: rs(28) }}>🌍</Text>
          </View>
        </View>
        <View style={s.statsRow}>
          <View
            style={[
              s.statChip,
              { backgroundColor: isSaving ? "#E8F5E9" : "#FFF3E0" },
            ]}
          >
            <Text style={s.statChipIcon}>{isSaving ? "♻️" : "🌱"}</Text>
            <Text
              style={[
                s.statChipVal,
                { color: isSaving ? "#2E7D32" : "#E65100" },
              ]}
            >
              {carbonAbs} kg
            </Text>
            <Text style={s.statChipLbl}>
              {isSaving ? "CO₂ saved" : "CO₂ emitted"}
            </Text>
          </View>
          <View style={[s.statChip, { backgroundColor: "#FFF8E1" }]}>
            <Text
              style={[s.statChipVal, { color: "#F9A825", marginTop: rs(6) }]}
            >
              +{logResult.tokens}
            </Text>
            <Text style={s.statChipLbl}>Tokens earned</Text>
          </View>
        </View>
        <View style={s.divider} />
        <View style={s.tipCard}>
          <View style={s.tipTopRow}>
            <View
              style={[
                s.aiBadge,
                mlRecommendation ? s.aiBadgeML : s.aiBadgeStatic,
              ]}
            >
              <Text style={s.aiBadgeText}>
                {mlRecommendation ? "AI Recommendation" : "Eco Tip"}
              </Text>
            </View>
          </View>
          {mlRecommendation ? (
            <>
              <View style={s.tipHeaderRow}>
                <View style={s.tipIconWrap}>
                  <Text style={s.tipIcon}>
                    {mlRecommendation.category === "transport"
                      ? "🚌"
                      : mlRecommendation.category === "food"
                        ? "🥗"
                        : mlRecommendation.category === "energy"
                          ? "⚡"
                          : "♻️"}
                  </Text>
                </View>
                <Text style={s.tipTitle}>{mlRecommendation.title}</Text>
              </View>
              <Text style={s.tipBody}>{mlRecommendation.description}</Text>
              <View style={s.mlMetaRow}>
                <View style={s.mlMetaChip}>
                  <Text style={s.mlMetaText}>
                    Saves ~{Math.round(mlRecommendation.impact_kg_co2_year)}{" "}
                    kg/year
                  </Text>
                </View>
                <View style={[s.mlMetaChip, { backgroundColor: "#E8F5E9" }]}>
                  <Text style={[s.mlMetaText, { color: "#2E7D32" }]}>
                    Feasibility: {mlRecommendation.feasibility_score}%
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <>
              <View style={s.tipHeaderRow}>
                <View style={s.tipIconWrap}>
                  <Text style={s.tipIcon}>{tip.icon}</Text>
                </View>
                <Text style={s.tipTitle}>{tip.title}</Text>
              </View>
              <Text style={s.tipBody}>{tip.body}</Text>
              <View style={s.tipFooter}>
                <Text style={s.tipFooterIcon}>💚</Text>
                <Text style={s.tipFooterText}>{tip.saving}</Text>
              </View>
            </>
          )}
        </View>
        <TouchableOpacity
          style={s.dismissBtn}
          onPress={onDismiss}
          activeOpacity={0.85}
        >
          <Text style={s.dismissText}>Got it. Keep going!</Text>
        </TouchableOpacity>
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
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
    paddingBottom: rs(38),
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
    marginBottom: rs(22),
  },
  celebRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: rs(16),
  },
  celebTitle: { fontSize: rs(21), fontWeight: "800", color: "#1B1B1B" },
  celebSub: { fontSize: rs(13), color: "#9E9E9E", marginTop: rs(3) },
  iconBadge: {
    width: rs(52),
    height: rs(52),
    borderRadius: rs(16),
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
  },
  statsRow: { flexDirection: "row", gap: rs(12), marginBottom: rs(20) },
  statChip: {
    flex: 1,
    borderRadius: rs(16),
    padding: rs(14),
    alignItems: "center",
  },
  statChipIcon: { fontSize: rs(20), marginBottom: rs(4) },
  statChipVal: { fontSize: rs(18), fontWeight: "800", marginBottom: rs(2) },
  statChipLbl: { fontSize: rs(11), color: "#9E9E9E", fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#F0F0F0", marginBottom: rs(18) },
  tipCard: {
    backgroundColor: "#F7FDF7",
    borderRadius: rs(18),
    padding: rs(16),
    marginBottom: rs(20),
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  tipTopRow: { flexDirection: "row", marginBottom: rs(10) },
  aiBadge: {
    borderRadius: rs(8),
    paddingHorizontal: rs(9),
    paddingVertical: rs(4),
  },
  aiBadgeML: { backgroundColor: "#1565C0" },
  aiBadgeStatic: { backgroundColor: "#1B5E20" },
  aiBadgeText: {
    fontSize: rs(10),
    fontWeight: "800",
    color: "#FFF",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  tipHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(10),
    marginBottom: rs(10),
  },
  tipIconWrap: {
    width: rs(42),
    height: rs(42),
    borderRadius: rs(12),
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
  },
  tipIcon: { fontSize: rs(22) },
  tipTitle: {
    flex: 1,
    fontSize: rs(15),
    fontWeight: "800",
    color: "#1B1B1B",
    lineHeight: rs(20),
  },
  tipBody: {
    fontSize: rs(13),
    color: "#555",
    lineHeight: rs(21),
    marginBottom: rs(12),
  },
  tipFooter: { flexDirection: "row", alignItems: "center", gap: rs(6) },
  tipFooterIcon: { fontSize: rs(14) },
  tipFooterText: { fontSize: rs(12), fontWeight: "700", color: "#2E7D32" },
  mlMetaRow: { flexDirection: "row", gap: rs(8), flexWrap: "wrap" },
  mlMetaChip: {
    backgroundColor: "#E3F2FD",
    borderRadius: rs(10),
    paddingHorizontal: rs(10),
    paddingVertical: rs(4),
  },
  mlMetaText: { fontSize: rs(11), fontWeight: "700", color: "#1565C0" },
  dismissBtn: {
    backgroundColor: "#1B5E20",
    borderRadius: rs(16),
    paddingVertical: rs(15),
    alignItems: "center",
  },
  dismissText: { fontSize: rs(15), fontWeight: "700", color: "#FFF" },
});
