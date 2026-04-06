// QuickLogModal.js
// popup modal for quick habit logging from the dashboard
// shows the activity name and lets user adjust the value (distance, quantity, or duration)
// pre fills with the default value from the quick action config

import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { scale as rs } from "../utils/responsive";

export default function QuickLogModal({ visible, action, onConfirm, onCancel }) {
  const [value, setValue] = useState("");

  useEffect(() => {
    if (visible && action) {
      const defaultVal = action[action.paramKey];
      setValue(String(defaultVal ?? ""));
    }
  }, [visible, action]);

  if (!action) return null;

  const handleConfirm = () => {
    const num = parseFloat(value);
    if (isNaN(num) || num <= 0) return;
    onConfirm(num);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        style={s.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={s.card}>
          <View style={s.header}>
            <Text style={s.emoji}>{action.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{action.label}</Text>
              <Text style={s.desc}>{action.desc}</Text>
            </View>
          </View>

          <Text style={s.inputLabel}>
            {action.paramKey === "distance_km"
              ? "Distance"
              : action.paramKey === "quantity_kg"
                ? "Quantity"
                : "Duration"}
          </Text>
          <View style={s.inputRow}>
            <TextInput
              style={s.input}
              value={value}
              onChangeText={setValue}
              keyboardType="numeric"
              selectTextOnFocus
              autoFocus
              placeholder="0"
              placeholderTextColor="#CCC"
            />
            <View style={s.unitBadge}>
              <Text style={s.unitText}>{action.unit}</Text>
            </View>
          </View>

          <View style={s.presets}>
            {getPresets(action).map((p) => (
              <TouchableOpacity
                key={p}
                style={[s.presetChip, String(p) === value && s.presetActive]}
                onPress={() => setValue(String(p))}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    s.presetText,
                    String(p) === value && s.presetTextActive,
                  ]}
                >
                  {p} {action.unit}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={s.buttons}>
            <TouchableOpacity
              style={s.cancelBtn}
              onPress={onCancel}
              activeOpacity={0.7}
            >
              <Text style={s.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                s.confirmBtn,
                (!value || parseFloat(value) <= 0) && s.confirmDisabled,
              ]}
              onPress={handleConfirm}
              activeOpacity={0.85}
              disabled={!value || parseFloat(value) <= 0}
            >
              <Text style={s.confirmText}>Log Activity</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function getPresets(action) {
  const base = action[action.paramKey] ?? 1;
  if (action.paramKey === "distance_km") {
    return [2, 5, 10, 20, 50].filter((v) => v !== base);
  }
  if (action.paramKey === "quantity_kg") {
    return [0.2, 0.5, 1, 2].filter((v) => v !== base);
  }
  // duration_hours
  return [1, 2, 4, 8].filter((v) => v !== base);
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.48)",
    justifyContent: "center",
    alignItems: "center",
    padding: rs(20),
  },
  card: {
    width: "100%",
    backgroundColor: "#FFF",
    borderRadius: rs(24),
    padding: rs(24),
    elevation: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(14),
    marginBottom: rs(22),
  },
  emoji: { fontSize: rs(36) },
  title: { fontSize: rs(18), fontWeight: "800", color: "#1B1B1B" },
  desc: { fontSize: rs(12), color: "#9E9E9E", marginTop: rs(2) },
  inputLabel: {
    fontSize: rs(12),
    fontWeight: "700",
    color: "#777",
    marginBottom: rs(8),
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: rs(10),
    marginBottom: rs(16),
  },
  input: {
    flex: 1,
    height: rs(52),
    backgroundColor: "#F5F7FA",
    borderRadius: rs(14),
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
    fontSize: rs(22),
    fontWeight: "700",
    color: "#1B1B1B",
    paddingHorizontal: rs(16),
    textAlign: "center",
  },
  unitBadge: {
    backgroundColor: "#E8F5E9",
    borderRadius: rs(10),
    paddingHorizontal: rs(14),
    paddingVertical: rs(14),
  },
  unitText: { fontSize: rs(14), fontWeight: "700", color: "#2E7D32" },
  presets: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: rs(8),
    marginBottom: rs(22),
  },
  presetChip: {
    backgroundColor: "#F5F7FA",
    borderRadius: rs(12),
    paddingHorizontal: rs(14),
    paddingVertical: rs(8),
    borderWidth: 1,
    borderColor: "#E8E8E8",
  },
  presetActive: {
    backgroundColor: "#E8F5E9",
    borderColor: "#2E7D32",
  },
  presetText: { fontSize: rs(12), fontWeight: "600", color: "#777" },
  presetTextActive: { color: "#2E7D32" },
  buttons: { flexDirection: "row", gap: rs(12) },
  cancelBtn: {
    flex: 1,
    paddingVertical: rs(14),
    borderRadius: rs(14),
    backgroundColor: "#F5F5F5",
    alignItems: "center",
  },
  cancelText: { fontSize: rs(14), fontWeight: "700", color: "#777" },
  confirmBtn: {
    flex: 2,
    paddingVertical: rs(14),
    borderRadius: rs(14),
    backgroundColor: "#1B5E20",
    alignItems: "center",
  },
  confirmDisabled: { opacity: 0.4 },
  confirmText: { fontSize: rs(14), fontWeight: "700", color: "#FFF" },
});
