// WelcomeScreen.js
// onboarding carousel that shows 4 slides explaining what the app does
// each slide has a gradient background, emoji icon, and description
// horizontal scrollview with pagination dots at the bottom
// first screen new users see before login/signup

import React, { useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  scale as rs,
  SCREEN_WIDTH as width,
  SCREEN_HEIGHT as height,
} from "../utils/responsive";

// the 4 onboarding slides
const slides = [
  {
    id: 1,
    title: "Track Your\nCarbon Footprint",
    description:
      "Monitor daily activities and see their real-time environmental impact.",
    emoji: "🌍",
    colors: ["#1B5E20", "#2E7D32"],
  },
  {
    id: 2,
    title: "Earn Eco\nTokens",
    description:
      "Complete sustainable challenges and earn rewards you can redeem.",
    emoji: "🪙",
    colors: ["#1B5E20", "#388E3C"],
  },
  {
    id: 3,
    title: "AI-Powered\nInsights",
    description:
      "Get personalized tips to reduce your carbon footprint every day.",
    emoji: "💻",
    colors: ["#1B5E20", "#2E7D32"],
  },
  {
    id: 4,
    title: "Join the\nCommunity",
    description:
      "Compete with others across UAE cities and climb the leaderboard.",
    emoji: "🏆",
    colors: ["#1B5E20", "#33691E"],
  },
];

export default function WelcomeScreen({ navigation }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollViewRef = useRef(null);

  const handleScroll = (event) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    setCurrentIndex(index);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />

      <ScrollView
        ref={scrollViewRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        style={styles.slidesArea}
      >
        {slides.map((slide) => (
          <LinearGradient
            key={slide.id}
            colors={slide.colors}
            style={styles.slide}
          >
            <Text style={styles.emoji}>{slide.emoji}</Text>
            <Text style={styles.slideTitle}>{slide.title}</Text>
            <Text style={styles.slideDescription}>{slide.description}</Text>
          </LinearGradient>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dotsRow}>
          {slides.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === currentIndex ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>

        <View style={styles.brandRow}>
          <Text style={styles.brandName}>EcoFy</Text>
          <Text style={styles.brandTagline}>UAE Carbon Tracker</Text>
        </View>

        <TouchableOpacity
          style={styles.loginBtn}
          onPress={() => navigation.navigate("Login")}
          activeOpacity={0.85}
        >
          <Text style={styles.loginBtnText}>LOGIN</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.signupBtn}
          onPress={() => navigation.navigate("Signup")}
          activeOpacity={0.85}
        >
          <Text style={styles.signupBtnText}>CREATE ACCOUNT</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const FOOTER_HEIGHT = height * 0.38;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#1B5E20" },
  slidesArea: { height: height - FOOTER_HEIGHT, flexGrow: 0 },
  slide: {
    width,
    height: height - FOOTER_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: rs(40),
  },
  emoji: { fontSize: rs(80), marginBottom: rs(28) },
  slideTitle: {
    fontSize: rs(34),
    fontWeight: "800",
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: rs(14),
    lineHeight: rs(42),
    letterSpacing: -0.5,
  },
  slideDescription: {
    fontSize: rs(15),
    color: "rgba(255,255,255,0.8)",
    textAlign: "center",
    lineHeight: rs(23),
    maxWidth: width * 0.8,
  },
  footer: {
    height: FOOTER_HEIGHT,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: rs(30),
    borderTopRightRadius: rs(30),
    paddingHorizontal: rs(28),
    paddingTop: rs(20),
    paddingBottom: rs(36),
    justifyContent: "space-between",
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: rs(6),
  },
  dot: { height: rs(5), borderRadius: rs(3) },
  dotActive: { width: rs(22), backgroundColor: "#2E7D32" },
  dotInactive: { width: rs(5), backgroundColor: "#C8E6C9" },
  brandRow: { alignItems: "center" },
  brandName: {
    fontSize: rs(26),
    fontWeight: "800",
    color: "#1B5E20",
    letterSpacing: -0.5,
  },
  brandTagline: {
    fontSize: rs(12),
    color: "#81C784",
    letterSpacing: 1,
    marginTop: rs(2),
    textTransform: "uppercase",
  },
  loginBtn: {
    backgroundColor: "#2E7D32",
    borderRadius: rs(14),
    paddingVertical: rs(16),
    alignItems: "center",
  },
  loginBtnText: {
    fontSize: rs(15),
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 1.5,
  },
  signupBtn: {
    borderWidth: 2,
    borderColor: "#2E7D32",
    borderRadius: rs(14),
    paddingVertical: rs(15),
    alignItems: "center",
  },
  signupBtnText: {
    fontSize: rs(15),
    fontWeight: "700",
    color: "#2E7D32",
    letterSpacing: 1.5,
  },
});
