// ChallengeDetailModal.js
// full screen modal for viewing and completing a challenge
// has multiple phases: detail view, gps tracking, arrival check, photo proof, submission
// tracks distance walked using location subscription and haversine formula
// verifies the user actually went to the challenge location before allowing completion

import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  Share,
  Image,
  Linking,
  Platform,
} from "react-native";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import api from "../services/api";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";

// difficulty level styling
const DIFF_CONFIG = {
  easy: { color: "#2E7D32", bg: "#E8F5E9", label: "Easy" },
  medium: { color: "#E65100", bg: "#FFF3E0", label: "Medium" },
  hard: { color: "#B71C1C", bg: "#FFEBEE", label: "Hard" },
};

// ignore gps jitter under 5m
const DRIFT_THRESHOLD_KM = 0.005;

// co2 saved per km walked vs driving
const CO2_PER_KM_SAVED = 0.21;

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const CO2_EQUIVALENCES = [
  { per: 0.5, text: "driving 2 km less" },
  { per: 1, text: "keeping 1 light off for a day" },
  { per: 2.5, text: "planting a small tree" },
  { per: 5, text: "skipping 1 short-haul flight meal" },
  { per: 10, text: "taking the bus for a month" },
  { per: 25, text: "going car-free for a week" },
  { per: 50, text: "powering a home for 3 days on solar" },
  { per: 100, text: "removing 1 car from the road for a month" },
];

function getImpactText(kgSaved) {
  for (let i = CO2_EQUIVALENCES.length - 1; i >= 0; i--) {
    if (kgSaved >= CO2_EQUIVALENCES[i].per) {
      const times = Math.round(kgSaved / CO2_EQUIVALENCES[i].per);
      return times > 1
        ? "Like " + CO2_EQUIVALENCES[i].text + " (x" + times + ")"
        : "Like " + CO2_EQUIVALENCES[i].text;
    }
  }
  return kgSaved + "kg CO2 saved";
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
}

// open location in maps app
function openInMaps(lat, lng, label) {
  const url = Platform.select({
    ios: "maps:?q=" + encodeURIComponent(label) + "&ll=" + lat + "," + lng,
    android: "geo:" + lat + "," + lng + "?q=" + lat + "," + lng + "(" + encodeURIComponent(label) + ")",
  });
  Linking.openURL(url).catch(() => {
    // fallback to web
    Linking.openURL(
      "https://www.google.com/maps/search/?api=1&query=" + lat + "," + lng,
    );
  });
}

// confetti animation
function ConfettiPiece({ color, startX, delay }) {
  const y = useRef(new Animated.Value(-20)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const rotate = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(y, {
          toValue: 700,
          duration: 2500,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 2500,
          useNativeDriver: true,
        }),
        Animated.timing(rotate, {
          toValue: 1,
          duration: 2500,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);
  const spin = rotate.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "720deg"],
  });
  return (
    <Animated.View
      style={{
        position: "absolute",
        top: 0,
        left: startX,
        width: 10,
        height: 10,
        borderRadius: 2,
        backgroundColor: color,
        transform: [{ translateY: y }, { rotate: spin }],
        opacity,
      }}
    />
  );
}
function Confetti() {
  const colors = [
    "#4CAF50",
    "#8BC34A",
    "#CDDC39",
    "#FFD700",
    "#FF9800",
    "#2196F3",
  ];
  const pieces = Array.from({ length: 25 }, (_, i) => ({
    id: i,
    color: colors[i % colors.length],
    startX: (i / 25) * (width - 10),
    delay: i * 100,
  }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((p) => (
        <ConfettiPiece key={p.id} {...p} />
      ))}
    </View>
  );
}

// challenge flow phases
const PHASE = {
  DETAIL: "detail",
  ARRIVING: "arriving",
  WALKING: "walking",
  PHOTO: "photo",
  SUBMITTING: "submitting",
  SUCCESS: "success",
};

export default function ChallengeDetailModal({
  visible,
  challenge,
  isCompleted,
  isJoined,
  onClose,
  onJoin,
  onMarkComplete,
}) {
  const [phase, setPhase] = useState(PHASE.DETAIL);
  const [userLoc, setUserLoc] = useState(null);
  const [distToSpot, setDistToSpot] = useState(null);
  const [locError, setLocError] = useState("");
  const [photoUri, setPhotoUri] = useState(null);
  const [completionResult, setCompletionResult] = useState(null);

  // walk tracking state
  const [walkDistKm, setWalkDistKm] = useState(0);
  const [walkSeconds, setWalkSeconds] = useState(0);
  const [walkCO2, setWalkCO2] = useState(0);
  const [avgSpeedKmh, setAvgSpeedKmh] = useState(0);
  const [walkSteps, setWalkSteps] = useState(0);

  // average stride ~0.75m → ~1333 steps per km
  const STEPS_PER_KM = 1333;

  const intervalRef = useRef(null);
  const timerRef = useRef(null);
  const lastGoodPoint = useRef(null);
  const walkDistRef = useRef(0);
  const walkPointsRef = useRef([]);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(0.85)).current;

  const requiredKm = challenge ? (challenge.required_distance_km || 0.5) : 0.5;

  useEffect(() => {
    if (!visible) resetAll();
  }, [visible]);

  useEffect(() => {
    if (phase === PHASE.ARRIVING || phase === PHASE.WALKING) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.25,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    }
    if (phase === PHASE.SUCCESS) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 80,
        useNativeDriver: true,
      }).start();
    }
  }, [phase]);

  const resetAll = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    intervalRef.current = null;
    timerRef.current = null;
    setPhase(PHASE.DETAIL);
    setUserLoc(null);
    setDistToSpot(null);
    setLocError("");
    setPhotoUri(null);
    setCompletionResult(null);
    setWalkDistKm(0);
    setWalkSeconds(0);
    setWalkCO2(0);
    setAvgSpeedKmh(0);
    lastGoodPoint.current = null;
    walkDistRef.current = 0;
    walkPointsRef.current = [];
    pulseAnim.setValue(1);
    scaleAnim.setValue(0.85);
  };

  const handleClose = () => {
    if (phase === PHASE.ARRIVING || phase === PHASE.WALKING) {
      Alert.alert(
        "Stop challenge?",
        "Your progress will be lost.",
        [
          { text: "Keep Going", style: "cancel" },
          {
            text: "Stop",
            style: "destructive",
            onPress: () => { resetAll(); onClose(); },
          },
        ],
      );
    } else {
      resetAll();
      onClose();
    }
  };

  // arriving phase. check if user is at the location
  const startArriving = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Location Required", "Please enable location services.");
      return;
    }

    // home challenges skip to photo
    if (challenge.home_challenge) {
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setUserLoc({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      } catch (e) { /* will retry on submit */ }
      setPhase(PHASE.PHOTO);
      return;
    }

    setPhase(PHASE.ARRIVING);
    setLocError("");

    const interval = setInterval(async () => {
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const { latitude, longitude } = loc.coords;
        setUserLoc({ latitude, longitude });
        const dist = haversineKm(latitude, longitude, challenge.lat, challenge.lng);
        setDistToSpot(dist);
        const radiusKm = (challenge.distance_radius || 500) / 1000;
        if (dist <= radiusKm) {
          clearInterval(interval);
          intervalRef.current = null;
          startWalking();
        }
      } catch (e) {
        setLocError("Could not read GPS. Check your location settings.");
      }
    }, 3000);
    intervalRef.current = interval;
  };

  // walking phase. track distance at location
  const startWalking = async () => {
    setPhase(PHASE.WALKING);
    setWalkDistKm(0);
    setWalkSeconds(0);
    setWalkCO2(0);
    setAvgSpeedKmh(0);
    setWalkSteps(0);
    lastGoodPoint.current = null;
    walkDistRef.current = 0;
    walkPointsRef.current = [];

    const startTime = Date.now();
    timerRef.current = setInterval(() => {
      const secs = Math.floor((Date.now() - startTime) / 1000);
      setWalkSeconds(secs);
      if (secs > 0 && walkDistRef.current > 0) {
        setAvgSpeedKmh(parseFloat((walkDistRef.current / (secs / 3600)).toFixed(1)));
      }
    }, 1000);

    // gps polling every 3s
    const interval = setInterval(async () => {
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const { latitude, longitude } = loc.coords;
        setUserLoc({ latitude, longitude });

        const point = { lat: latitude, lng: longitude, time: Date.now() };

        if (lastGoodPoint.current) {
          const segDist = haversineKm(
            lastGoodPoint.current.lat,
            lastGoodPoint.current.lng,
            latitude,
            longitude,
          );

          // skip gps jitter
          if (segDist < DRIFT_THRESHOLD_KM) return;

          // skip if too fast for walking (>15 km/h)
          const segTimeSec = (point.time - lastGoodPoint.current.time) / 1000;
          const segSpeedKmh = segTimeSec > 0 ? (segDist / (segTimeSec / 3600)) : 0;
          if (segSpeedKmh > 15) return;

          walkDistRef.current += segDist;
          setWalkDistKm(walkDistRef.current);
          setWalkCO2(parseFloat((walkDistRef.current * CO2_PER_KM_SAVED).toFixed(3)));
          setWalkSteps(Math.round(walkDistRef.current * STEPS_PER_KM));
        }

        lastGoodPoint.current = point;
        walkPointsRef.current.push(point);

        if (walkDistRef.current >= requiredKm) {
          clearInterval(interval);
          clearInterval(timerRef.current);
          intervalRef.current = null;
          timerRef.current = null;
          setPhase(PHASE.PHOTO);
        }
      } catch (e) {
        setLocError("GPS error. Keep the app open.");
      }
    }, 3000);
    intervalRef.current = interval;
  };

  // photo + submit
  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Camera Required", "Please allow camera access.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!result.canceled && result.assets && result.assets.length > 0) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  const submitToBackend = async () => {
    if (!photoUri) {
      Alert.alert("Photo Required", "Please take a photo to complete.");
      return;
    }
    setPhase(PHASE.SUBMITTING);
    try {
      const journeyData = {
        points: walkPointsRef.current,
        total_distance_km: parseFloat(walkDistRef.current.toFixed(3)),
        avg_speed_kmh: parseFloat(avgSpeedKmh.toFixed(1)),
        detected_mode: "walking",
        co2_saved: parseFloat((walkDistRef.current * CO2_PER_KM_SAVED).toFixed(3)),
        duration_seconds: walkSeconds,
        required_distance_km: requiredKm,
      };

      const response = await api.post(
        "/challenges/" + challenge.id + "/complete",
        {
          lat: userLoc ? userLoc.latitude : null,
          lng: userLoc ? userLoc.longitude : null,
          gps_data: userLoc
            ? {
                latitude: userLoc.latitude,
                longitude: userLoc.longitude,
                journey: journeyData,
              }
            : null,
          photo_url: photoUri,
        },
      );
      const data = response.data;
      if (!data.success) {
        if (data.message && data.message.includes("already completed")) {
          Alert.alert("Already Done!", "You already completed this challenge.");
          resetAll();
          onClose();
          return;
        }
        throw new Error(data.message || "Failed to complete challenge");
      }
      const comp = await AsyncStorage.getItem("completed_challenges");
      const existing = comp ? JSON.parse(comp) : [];
      if (!existing.includes(challenge.id)) {
        await AsyncStorage.setItem(
          "completed_challenges",
          JSON.stringify([...existing, challenge.id]),
        );
      }
      setCompletionResult(data);
      setPhase(PHASE.SUCCESS);
      onMarkComplete(challenge.id, data);
    } catch (err) {
      const msg =
        (err.response && err.response.data && err.response.data.message) ||
        err.message ||
        "Something went wrong. Try again.";
      if (msg.includes("already completed")) {
        Alert.alert("Already Done!", "You already completed this challenge.");
        resetAll();
        onClose();
        return;
      }
      Alert.alert("Error", msg);
      setPhase(PHASE.PHOTO);
    }
  };

  const shareResult = async () => {
    try {
      await Share.share({
        message:
          'I just completed the "' +
          (challenge ? challenge.title : "") +
          '" eco-challenge on EcoFy! Walked ' +
          walkDistRef.current.toFixed(1) +
          "km and saved " +
          (completionResult ? completionResult.carbon_saved : 0) +
          "kg CO2! #EcoFy #Sustainability #UAE",
      });
    } catch (e) { /* ignore */ }
  };

  if (!challenge) return null;
  const radiusKm = ((challenge.distance_radius || 500) / 1000).toFixed(1);
  const diffCfg = DIFF_CONFIG[challenge.difficulty] || DIFF_CONFIG.easy;
  const progressPct = Math.min(1, walkDistKm / requiredKm);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <View style={st.overlay}>
        <View style={st.sheet}>
          {phase === PHASE.SUCCESS ? <Confetti /> : null}

          {/* detail phase */}
          {phase === PHASE.DETAIL ? (
            <>
              <View style={[st.header, { backgroundColor: diffCfg.color }]}>
                <View style={{ flex: 1 }}>
                  <Text style={st.headerTitle}>{challenge.title}</Text>
                  <Text style={st.headerSub}>
                    {challenge.city + " | " + challenge.difficulty.toUpperCase()}
                  </Text>
                </View>
                <TouchableOpacity onPress={handleClose} style={st.closeBtn}>
                  <Text style={st.closeText}>{"X"}</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={st.body} showsVerticalScrollIndicator={false}>
                {challenge.theme ? (
                  <View style={st.themeBadge}>
                    <Text style={st.themeBadgeText}>{challenge.theme}</Text>
                  </View>
                ) : null}
                <Text style={st.desc}>{challenge.description}</Text>

                {/* Open in Maps button */}
                {!challenge.home_challenge ? (
                  <TouchableOpacity
                    style={st.mapsBtn}
                    onPress={() => openInMaps(challenge.lat, challenge.lng, challenge.title)}
                  >
                    <Text style={st.mapsBtnText}>{"Open in Maps"}</Text>
                  </TouchableOpacity>
                ) : null}

                <View style={st.statsGrid}>
                  <View style={[st.statBox, { borderColor: "#FFC107" }]}>
                    <Text style={[st.statVal, { color: "#F57F17" }]}>
                      {String(challenge.tokens)}
                    </Text>
                    <Text style={st.statLabel}>{"Tokens"}</Text>
                  </View>
                  <View style={[st.statBox, { borderColor: "#4CAF50" }]}>
                    <Text style={[st.statVal, { color: "#2E7D32" }]}>
                      {challenge.carbon_saved + "kg"}
                    </Text>
                    <Text style={st.statLabel}>{"Max CO2"}</Text>
                  </View>
                  {!challenge.home_challenge ? (
                    <View style={[st.statBox, { borderColor: "#1565C0" }]}>
                      <Text style={[st.statVal, { color: "#1565C0" }]}>
                        {requiredKm + "km"}
                      </Text>
                      <Text style={st.statLabel}>{"Walk"}</Text>
                    </View>
                  ) : null}
                </View>

                {typeof challenge.completions === "number" && challenge.completions > 0 ? (
                  <View style={st.socialRow}>
                    <Text style={st.socialText}>
                      {challenge.completions + " people completed this"}
                    </Text>
                  </View>
                ) : null}

                {/* How it works */}
                {!challenge.home_challenge ? (
                  <View style={st.journeyInfoBox}>
                    <Text style={st.journeyInfoTitle}>{"How it works"}</Text>
                    <Text style={st.journeyInfoText}>
                      {"1. Head to the location\n2. Open the challenge when you arrive\n3. GPS confirms you are at the spot\n4. Walk " + requiredKm + " km at the location\n5. Take a photo and earn your reward!"}
                    </Text>
                  </View>
                ) : (
                  <View style={st.infoRow}>
                    <Text style={st.infoText}>
                      {"Complete this at home and take a photo as proof"}
                    </Text>
                  </View>
                )}

                {isCompleted ? (
                  <View style={[st.btn, { backgroundColor: "#4CAF50" }]}>
                    <Text style={st.btnText}>{"Completed!"}</Text>
                  </View>
                ) : isJoined ? (
                  <TouchableOpacity
                    style={[st.btn, { backgroundColor: "#2E7D32" }]}
                    onPress={startArriving}
                  >
                    <Text style={st.btnText}>
                      {challenge.home_challenge ? "Take Photo and Complete" : "Start Challenge"}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={[st.btn, { backgroundColor: "#1565C0" }]}
                    onPress={() => onJoin(challenge)}
                  >
                    <Text style={st.btnText}>{"Join Challenge"}</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={st.backBtn} onPress={handleClose}>
                  <Text style={st.backBtnText}>{"Back to List"}</Text>
                </TouchableOpacity>
              </ScrollView>
            </>
          ) : null}

          {/* arriving phase */}
          {phase === PHASE.ARRIVING ? (
            <>
              <View style={[st.header, { backgroundColor: "#1565C0" }]}>
                <View style={{ flex: 1 }}>
                  <Text style={st.headerTitle}>{"Go to the spot"}</Text>
                  <Text style={st.headerSub}>{challenge.title}</Text>
                </View>
                <TouchableOpacity onPress={handleClose} style={st.closeBtn}>
                  <Text style={st.closeText}>{"X"}</Text>
                </TouchableOpacity>
              </View>
              <View style={st.trackBody}>
                <Animated.View
                  style={[st.pingCircle, { transform: [{ scale: pulseAnim }] }]}
                >
                  <Text style={st.pingText}>{"GPS"}</Text>
                </Animated.View>
                <Text style={st.distText}>
                  {distToSpot !== null
                    ? distToSpot < 1
                      ? Math.round(distToSpot * 1000) + " m away"
                      : distToSpot.toFixed(2) + " km away"
                    : "Getting your location..."}
                </Text>
                <Text style={st.trackHint}>
                  {"Get within " + radiusKm + " km of the location"}
                </Text>

                <TouchableOpacity
                  style={st.mapsBtn}
                  onPress={() => openInMaps(challenge.lat, challenge.lng, challenge.title)}
                >
                  <Text style={st.mapsBtnText}>{"Open in Maps"}</Text>
                </TouchableOpacity>

                {locError ? <Text style={st.errorText}>{locError}</Text> : null}
                <View style={st.warningRow}>
                  <Text style={st.warningText}>
                    {"GPS updates every 3 seconds | You can close this and come back when you arrive"}
                  </Text>
                </View>
              </View>
            </>
          ) : null}

          {/* walking phase */}
          {phase === PHASE.WALKING ? (
            <>
              <View style={[st.header, { backgroundColor: "#2E7D32" }]}>
                <View style={{ flex: 1 }}>
                  <Text style={st.headerTitle}>{"Walk now!"}</Text>
                  <Text style={st.headerSub}>{challenge.title}</Text>
                </View>
                <TouchableOpacity onPress={handleClose} style={st.closeBtn}>
                  <Text style={st.closeText}>{"X"}</Text>
                </TouchableOpacity>
              </View>
              <ScrollView contentContainerStyle={st.trackBody}>
                <Animated.View
                  style={[
                    st.pingCircle,
                    { backgroundColor: "#E8F5E920", transform: [{ scale: pulseAnim }] },
                  ]}
                >
                  <Text style={[st.pingText, { color: "#2E7D32" }]}>{"W"}</Text>
                </Animated.View>

                {/* Progress bar */}
                <View style={st.progressBarBg}>
                  <View style={[st.progressBarFill, { width: (progressPct * 100) + "%" }]} />
                </View>
                <Text style={st.progressLabel}>
                  {walkDistKm < 0.01
                    ? "0m"
                    : walkDistKm < 1
                      ? Math.round(walkDistKm * 1000) + "m"
                      : walkDistKm.toFixed(2) + "km"}
                  {" / " + requiredKm + "km"}
                </Text>

                {/* Walk stats */}
                <View style={st.journeyStatsRow}>
                  <View style={st.journeyStat}>
                    <Text style={st.journeyStatVal}>{formatTime(walkSeconds)}</Text>
                    <Text style={st.journeyStatLbl}>{"Time"}</Text>
                  </View>
                  <View style={st.journeyStat}>
                    <Text style={st.journeyStatVal}>
                      {avgSpeedKmh > 0 ? avgSpeedKmh.toFixed(1) : "0.0"}
                    </Text>
                    <Text style={st.journeyStatLbl}>{"km/h"}</Text>
                  </View>
                  <View style={st.journeyStat}>
                    <Text style={[st.journeyStatVal, { color: "#1565C0" }]}>
                      {walkSteps > 0 ? walkSteps.toLocaleString() : "0"}
                    </Text>
                    <Text style={st.journeyStatLbl}>{"Steps"}</Text>
                  </View>
                  <View style={st.journeyStat}>
                    <Text style={[st.journeyStatVal, { color: "#2E7D32" }]}>
                      {walkCO2 < 0.01
                        ? Math.round(walkCO2 * 1000) + "g"
                        : walkCO2.toFixed(2) + "kg"}
                    </Text>
                    <Text style={st.journeyStatLbl}>{"CO2 Saved"}</Text>
                  </View>
                </View>

                <View style={st.walkTipBox}>
                  <Text style={st.walkTipText}>
                    {"Keep walking! The app only counts real steps (GPS drift is filtered out). Movements under 5m are ignored."}
                  </Text>
                </View>

                {locError ? <Text style={st.errorText}>{locError}</Text> : null}
              </ScrollView>
            </>
          ) : null}

          {/* photo phase */}
          {phase === PHASE.PHOTO ? (
            <>
              <View style={[st.header, { backgroundColor: "#2E7D32" }]}>
                <View style={{ flex: 1 }}>
                  <Text style={st.headerTitle}>
                    {challenge.home_challenge ? "Take a Photo" : "Walk Complete!"}
                  </Text>
                  <Text style={st.headerSub}>{challenge.title}</Text>
                </View>
                <TouchableOpacity onPress={handleClose} style={st.closeBtn}>
                  <Text style={st.closeText}>{"X"}</Text>
                </TouchableOpacity>
              </View>
              <View style={st.trackBody}>
                {/* Walk summary */}
                {!challenge.home_challenge && walkDistRef.current > 0 ? (
                  <View style={st.journeySummaryBox}>
                    <Text style={st.journeySummaryTitle}>{"Walk Summary"}</Text>
                    <View style={st.journeySummaryRow}>
                      <Text style={st.journeySummaryItem}>
                        {walkDistRef.current.toFixed(2) + " km"}
                      </Text>
                      <Text style={st.journeySummaryItem}>{formatTime(walkSeconds)}</Text>
                      <Text style={st.journeySummaryItem}>
                        {avgSpeedKmh.toFixed(1) + " km/h"}
                      </Text>
                    </View>
                    <Text style={st.journeySummaryCO2}>
                      {"You saved " +
                        (walkCO2 < 0.01 ? Math.round(walkCO2 * 1000) + "g" : walkCO2.toFixed(2) + "kg") +
                        " CO2 by walking!"}
                    </Text>
                  </View>
                ) : null}

                <Text style={st.arrivedDesc}>
                  {challenge.photo_hint || "Take a photo to complete the challenge."}
                </Text>
                {photoUri ? (
                  <View style={st.photoPreview}>
                    <Image source={{ uri: photoUri }} style={st.photoImg} />
                    <TouchableOpacity style={st.retakeBtn} onPress={takePhoto}>
                      <Text style={st.retakeBtnText}>{"Retake"}</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[st.btn, { backgroundColor: "#1565C0" }]}
                    onPress={takePhoto}
                  >
                    <Text style={st.btnText}>{"Open Camera"}</Text>
                  </TouchableOpacity>
                )}
                {photoUri ? (
                  <TouchableOpacity
                    style={[st.btn, { backgroundColor: "#2E7D32", marginTop: rs(12) }]}
                    onPress={submitToBackend}
                  >
                    <Text style={st.btnText}>{"Submit and Complete"}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </>
          ) : null}

          {/* submitting */}
          {phase === PHASE.SUBMITTING ? (
            <View style={st.centeredBody}>
              <ActivityIndicator size="large" color="#4CAF50" />
              <Text style={st.submittingText}>{"Verifying your walk..."}</Text>
            </View>
          ) : null}

          {/* success */}
          {phase === PHASE.SUCCESS ? (
            <>
              <View style={[st.header, { backgroundColor: "#1B5E20" }]}>
                <View style={{ flex: 1 }}>
                  <Text style={st.headerTitle}>{"Challenge Complete!"}</Text>
                  <Text style={st.headerSub}>{challenge.title}</Text>
                </View>
                <TouchableOpacity onPress={handleClose} style={st.closeBtn}>
                  <Text style={st.closeText}>{"X"}</Text>
                </TouchableOpacity>
              </View>
              <Animated.View style={[st.successBody, { transform: [{ scale: scaleAnim }] }]}>
                <Text style={st.successEmoji}>{"Done"}</Text>

                {!challenge.home_challenge && walkDistRef.current > 0 ? (
                  <View style={[st.walkBadge, { marginBottom: rs(12) }]}>
                    <Text style={st.walkBadgeText}>
                      {"Walked " + walkDistRef.current.toFixed(1) + " km"}
                    </Text>
                  </View>
                ) : null}

                <View style={st.statsGrid}>
                  <View style={[st.statBox, { borderColor: "#FFC107" }]}>
                    <Text style={[st.statVal, { color: "#F57F17" }]}>
                      {"+" + (completionResult ? completionResult.tokens_awarded : 0)}
                    </Text>
                    <Text style={st.statLabel}>{"Tokens Earned"}</Text>
                  </View>
                  <View style={[st.statBox, { borderColor: "#4CAF50" }]}>
                    <Text style={[st.statVal, { color: "#2E7D32" }]}>
                      {(completionResult ? completionResult.carbon_saved : 0) + "kg"}
                    </Text>
                    <Text style={st.statLabel}>{"CO2 Saved"}</Text>
                  </View>
                </View>
                <View style={st.impactCard}>
                  <Text style={st.impactTitle}>{"Your Impact"}</Text>
                  <Text style={st.impactText}>
                    {"You saved " + (completionResult ? completionResult.carbon_saved : 0) + "kg CO2"}
                  </Text>
                  <Text style={st.impactEquiv}>
                    {getImpactText(completionResult ? completionResult.carbon_saved : 0)}
                  </Text>
                </View>
                {completionResult && completionResult.new_totals ? (
                  <Text style={st.totalsText}>
                    {"Total: " + completionResult.new_totals.eco_tokens + " tokens"}
                  </Text>
                ) : null}
                <TouchableOpacity
                  style={[st.btn, { backgroundColor: "#1565C0" }]}
                  onPress={shareResult}
                >
                  <Text style={st.btnText}>{"Share Achievement"}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[st.btn, { backgroundColor: "#2E7D32" }]}
                  onPress={handleClose}
                >
                  <Text style={st.btnText}>{"Back to Challenges"}</Text>
                </TouchableOpacity>
              </Animated.View>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: rs(24),
    borderTopRightRadius: rs(24),
    maxHeight: "88%",
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: rs(18),
    gap: rs(12),
  },
  headerTitle: { fontSize: rs(17), fontWeight: "700", color: "#FFFFFF" },
  headerSub: { fontSize: rs(11), color: "rgba(255,255,255,0.8)", marginTop: rs(2) },
  closeBtn: {
    width: rs(32),
    height: rs(32),
    borderRadius: rs(16),
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  closeText: { color: "#FFFFFF", fontSize: rs(14), fontWeight: "700" },
  body: { padding: rs(20) },
  themeBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#E8F5E9",
    borderRadius: rs(8),
    paddingHorizontal: rs(10),
    paddingVertical: rs(4),
    marginBottom: rs(10),
  },
  themeBadgeText: { fontSize: rs(11), fontWeight: "700", color: "#2E7D32", letterSpacing: 0.5 },
  desc: { fontSize: rs(14), color: "#444", lineHeight: rs(22), marginBottom: rs(16) },
  // maps btn
  mapsBtn: {
    backgroundColor: "#E3F2FD",
    borderRadius: rs(12),
    paddingVertical: rs(12),
    alignItems: "center",
    marginBottom: rs(14),
    borderWidth: 1,
    borderColor: "#90CAF9",
  },
  mapsBtnText: { fontSize: rs(14), fontWeight: "700", color: "#1565C0" },
  statsGrid: { flexDirection: "row", gap: rs(10), marginBottom: rs(16) },
  statBox: {
    flex: 1,
    backgroundColor: "#FAFAFA",
    borderRadius: rs(14),
    padding: rs(12),
    alignItems: "center",
    borderWidth: 1.5,
  },
  statVal: { fontSize: rs(18), fontWeight: "800", marginBottom: rs(2) },
  statLabel: { fontSize: rs(10), color: "#9E9E9E", fontWeight: "600" },
  socialRow: {
    backgroundColor: "#F3E5F5",
    borderRadius: rs(10),
    padding: rs(10),
    marginBottom: rs(12),
    alignItems: "center",
  },
  socialText: { fontSize: rs(12), color: "#6A1B9A", fontWeight: "600" },
  infoRow: {
    backgroundColor: "#E8F5E9",
    borderRadius: rs(12),
    padding: rs(12),
    marginBottom: rs(16),
  },
  infoText: { fontSize: rs(13), color: "#2E7D32", textAlign: "center", lineHeight: rs(18) },
  journeyInfoBox: {
    backgroundColor: "#E3F2FD",
    borderRadius: rs(14),
    padding: rs(14),
    marginBottom: rs(16),
    borderWidth: 1,
    borderColor: "#90CAF9",
  },
  journeyInfoTitle: {
    fontSize: rs(12),
    fontWeight: "800",
    color: "#1565C0",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: rs(8),
  },
  journeyInfoText: { fontSize: rs(12), color: "#1565C0", lineHeight: rs(20) },
  btn: { borderRadius: rs(14), paddingVertical: rs(15), alignItems: "center", marginBottom: rs(10) },
  btnText: { fontSize: rs(15), fontWeight: "700", color: "#FFFFFF" },
  backBtn: { borderRadius: rs(14), paddingVertical: rs(12), alignItems: "center", marginBottom: rs(20) },
  backBtnText: { fontSize: rs(14), color: "#9E9E9E", fontWeight: "500" },
  trackBody: { padding: rs(24), alignItems: "center" },
  pingCircle: {
    width: rs(90),
    height: rs(90),
    borderRadius: rs(45),
    backgroundColor: "#E3F2FD",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: rs(12),
  },
  pingText: { fontSize: rs(28), fontWeight: "800", color: "#1565C0" },
  distText: { fontSize: rs(22), fontWeight: "800", color: "#1565C0", marginBottom: rs(8) },
  trackHint: { fontSize: rs(13), color: "#888", textAlign: "center", marginBottom: rs(12) },
  errorText: { fontSize: rs(13), color: "#F44336", textAlign: "center", marginBottom: rs(12) },
  warningRow: {
    backgroundColor: "#F5F5F5",
    borderRadius: rs(10),
    padding: rs(10),
    marginTop: rs(12),
    width: "100%",
    alignItems: "center",
  },
  warningText: { fontSize: rs(11), color: "#999", fontWeight: "500", textAlign: "center" },
  // progress bar
  progressBarBg: {
    width: "100%",
    height: rs(12),
    backgroundColor: "#E0E0E0",
    borderRadius: rs(6),
    marginBottom: rs(8),
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    backgroundColor: "#4CAF50",
    borderRadius: rs(6),
  },
  progressLabel: {
    fontSize: rs(16),
    fontWeight: "800",
    color: "#2E7D32",
    marginBottom: rs(16),
  },
  // walk stats
  journeyStatsRow: {
    flexDirection: "row",
    width: "100%",
    justifyContent: "space-around",
    marginBottom: rs(16),
    backgroundColor: "#F5F5F5",
    borderRadius: rs(14),
    paddingVertical: rs(14),
  },
  journeyStat: { alignItems: "center" },
  journeyStatVal: { fontSize: rs(18), fontWeight: "800", color: "#333", marginBottom: rs(2) },
  journeyStatLbl: {
    fontSize: rs(10),
    fontWeight: "600",
    color: "#999",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  // walk tip
  walkTipBox: {
    backgroundColor: "#FFF3E0",
    borderRadius: rs(12),
    padding: rs(12),
    width: "100%",
  },
  walkTipText: { fontSize: rs(11), color: "#E65100", textAlign: "center", lineHeight: rs(16) },
  // walk summary
  journeySummaryBox: {
    backgroundColor: "#E8F5E9",
    borderRadius: rs(14),
    padding: rs(14),
    width: "100%",
    alignItems: "center",
    marginBottom: rs(16),
    borderWidth: 1,
    borderColor: "#A5D6A7",
  },
  journeySummaryTitle: {
    fontSize: rs(11),
    fontWeight: "700",
    color: "#2E7D32",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: rs(8),
  },
  journeySummaryRow: { flexDirection: "row", gap: rs(16), marginBottom: rs(6) },
  journeySummaryItem: { fontSize: rs(14), fontWeight: "700", color: "#1B5E20" },
  journeySummaryCO2: { fontSize: rs(12), color: "#2E7D32", fontWeight: "600" },
  arrivedDesc: {
    fontSize: rs(14),
    color: "#444",
    textAlign: "center",
    lineHeight: rs(22),
    marginBottom: rs(24),
  },
  photoPreview: { alignItems: "center", marginBottom: rs(8), width: "100%" },
  photoImg: { width: rs(200), height: rs(200), borderRadius: rs(16), marginBottom: rs(8) },
  retakeBtn: {
    paddingHorizontal: rs(16),
    paddingVertical: rs(8),
    borderRadius: rs(10),
    borderWidth: 1.5,
    borderColor: "#1565C0",
  },
  retakeBtnText: { fontSize: rs(13), color: "#1565C0", fontWeight: "600" },
  centeredBody: { padding: rs(60), alignItems: "center", gap: rs(16) },
  submittingText: { fontSize: rs(15), color: "#555" },
  successBody: { padding: rs(24), alignItems: "center" },
  successEmoji: { fontSize: rs(28), fontWeight: "800", color: "#4CAF50", marginBottom: rs(16) },
  walkBadge: {
    backgroundColor: "#2E7D32",
    paddingHorizontal: rs(16),
    paddingVertical: rs(8),
    borderRadius: rs(20),
  },
  walkBadgeText: { fontSize: rs(13), fontWeight: "700", color: "#FFFFFF" },
  impactCard: {
    backgroundColor: "#E8F5E9",
    borderRadius: rs(16),
    padding: rs(18),
    width: "100%",
    alignItems: "center",
    marginBottom: rs(16),
    borderWidth: 1,
    borderColor: "#A5D6A7",
  },
  impactTitle: {
    fontSize: rs(11),
    color: "#2E7D32",
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: rs(6),
  },
  impactText: { fontSize: rs(16), fontWeight: "800", color: "#1B5E20", marginBottom: rs(4) },
  impactEquiv: { fontSize: rs(13), color: "#388E3C", fontStyle: "italic" },
  totalsText: { fontSize: rs(13), color: "#AAA", textAlign: "center", marginBottom: rs(16) },
});
