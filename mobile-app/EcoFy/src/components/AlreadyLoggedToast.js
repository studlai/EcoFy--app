// AlreadyLoggedToast.js
// animated toast notification that slides down from the top when user tries to log
// the same activity twice in one day (backend returns 409)
// auto dismisses after about 3 seconds

import React, { useRef, useEffect } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { scale as rs } from "../utils/responsive";

export default function AlreadyLoggedToast({ visible, activity, onHide }) {
  const slideAnim = useRef(new Animated.Value(-100)).current;

  useEffect(() => {
    if (visible) {
      Animated.sequence([
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.delay(2800),
        Animated.timing(slideAnim, {
          toValue: -100,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => onHide?.());
    }
  }, [visible]);

  if (!visible) return null;

  const label = (activity || "activity")
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return (
    <Animated.View
      style={[s.wrap, { transform: [{ translateY: slideAnim }] }]}
    >
      <Text style={s.icon}>{"📅"}</Text>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>
          {`${label} limit reached (3/3)`}
        </Text>
        <Text style={s.sub}>
          {"You've logged 3 " + label.toLowerCase() + " habits today. Try a different category!"}
        </Text>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: rs(60),
    left: rs(16),
    right: rs(16),
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1B5E20",
    borderRadius: rs(16),
    paddingHorizontal: rs(16),
    paddingVertical: rs(12),
    gap: rs(10),
    zIndex: 200,
    elevation: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
  },
  icon: { fontSize: rs(22) },
  title: { fontSize: rs(13), fontWeight: "800", color: "#FFF" },
  sub: {
    fontSize: rs(11),
    color: "rgba(255,255,255,0.75)",
    marginTop: rs(2),
  },
});
