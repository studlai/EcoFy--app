// MapScreen.js
// full screen map with gps commute tracking and nearby challenge pins
// user picks a transport mode (walk/car/bus/metro) then starts tracking
// tracks distance in real time using location subscription and haversine formula
// after stopping it shows a trip summary with co2 saved and option to log the habit

import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Alert,
} from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api, { habitsAPI } from "../services/api";
import ChallengeDetailModal from "../components/ChallengeDetailModal";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";

// transport modes with their co2 per km (car is 0 because it emits, doesnt save)
const MODES = {
  walk: { label: "Walk", color: "#4CAF50", co2PerKm: 0.21, habit: "walk" },
  car: { label: "Car", color: "#F44336", co2PerKm: 0, habit: "car" },
  bus: { label: "Bus", color: "#FF9800", co2PerKm: 0.14, habit: "bus" },
  metro: { label: "Metro", color: "#9C27B0", co2PerKm: 0.18, habit: "metro" },
};
const MODE_KEYS = Object.keys(MODES);

// haversine distance in km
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

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
}

const ChallengeDot = React.memo(({ done }) => (
  <View style={[st.chalDot, done ? st.chalDotDone : null]} />
));

// map view with GPS commute tracking and challenge pins
export default function MapScreen({ navigation }) {
  const mapRef = useRef(null);

  const [userLoc, setUserLoc] = useState(null);
  const [locReady, setLocReady] = useState(false);

  const [challenges, setChallenges] = useState([]);
  const [completedIds, setCompletedIds] = useState([]);
  const [joinedIds, setJoinedIds] = useState([]);
  const [selectedChallenge, setSelectedChallenge] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  const [showModePicker, setShowModePicker] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [trackMode, setTrackMode] = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [trackDistance, setTrackDistance] = useState(0);
  const [trackDuration, setTrackDuration] = useState(0);
  const locationSub = useRef(null);
  const timerRef = useRef(null);

  const [showSummary, setShowSummary] = useState(false);
  const [summaryData, setSummaryData] = useState(null);
  const [savingHabit, setSavingHabit] = useState(false);

  const [todayStats, setTodayStats] = useState({
    distance: 0,
    co2: 0,
    trips: 0,
  });

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const panelSlide = useRef(new Animated.Value(200)).current;

  useEffect(() => {
    getLocation();
    fetchChallenges();
    loadProgress();
    loadTodayStats();
  }, []);

  const getLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const coords = { lat: loc.coords.latitude, lng: loc.coords.longitude };
        setUserLoc(coords);
        mapRef.current?.animateToRegion(
          {
            latitude: coords.lat,
            longitude: coords.lng,
            latitudeDelta: 0.08,
            longitudeDelta: 0.08,
          },
          1000,
        );
      }
    } catch (e) {
      /* silent */
    } finally {
      setLocReady(true);
    }
  };

  const fetchChallenges = async () => {
    try {
      const res = await api.get("/challenges");
      const data = res.data.challenges || res.data || [];
      setChallenges(data.filter((c) => !c.home_challenge));
    } catch (e) {
      /* silent */
    }
  };

  const loadProgress = async () => {
    try {
      const comp = await AsyncStorage.getItem("completed_challenges");
      if (comp) setCompletedIds(JSON.parse(comp));
      const joined = await AsyncStorage.getItem("joined_challenges");
      if (joined) setJoinedIds(JSON.parse(joined));
    } catch (e) {
      /* ignore */
    }
  };

  const loadTodayStats = async () => {
    try {
      const key = "today_commute_" + new Date().toISOString().slice(0, 10);
      const saved = await AsyncStorage.getItem(key);
      if (saved) setTodayStats(JSON.parse(saved));
    } catch (e) {
      /* ignore */
    }
  };

  const saveTodayStats = async (newStats) => {
    try {
      const key = "today_commute_" + new Date().toISOString().slice(0, 10);
      await AsyncStorage.setItem(key, JSON.stringify(newStats));
    } catch (e) {
      /* ignore */
    }
  };

  // start GPS tracking for the selected transport mode
  const startTracking = async (mode) => {
    setShowModePicker(false);
    setTrackMode(mode);
    setTracking(true);
    setRouteCoords([]);
    setTrackDistance(0);
    setTrackDuration(0);
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    ).start();

    timerRef.current = setInterval(() => {
      setTrackDuration((d) => d + 1);
    }, 1000);

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Location Required",
        "Enable location to track your commute.",
      );
      stopTracking(true);
      return;
    }

    locationSub.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        distanceInterval: 10,
        timeInterval: 3000,
      },
      (loc) => {
        const newPoint = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        };
        setRouteCoords((prev) => {
          if (prev.length > 0) {
            const last = prev[prev.length - 1];
            const segDist = haversineKm(
              last.latitude,
              last.longitude,
              newPoint.latitude,
              newPoint.longitude,
            );
            // skip noise (<5m) or gps jumps (>2km)
            if (segDist < 0.005 || segDist > 2) return prev;
            setTrackDistance((d) => d + segDist);
          }
          return [...prev, newPoint];
        });

        mapRef.current?.animateToRegion(
          {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
            latitudeDelta: 0.015,
            longitudeDelta: 0.015,
          },
          500,
        );
      },
    );
  };

  const stopTracking = (cancelled = false) => {
    if (locationSub.current) {
      locationSub.current.remove();
      locationSub.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    pulseAnim.stopAnimation();
    pulseAnim.setValue(1);

    if (cancelled || trackDistance < 0.05) {
      setTracking(false);
      setTrackMode(null);
      if (!cancelled && trackDistance < 0.05) {
        const modeLabel = trackMode
          ? MODES[trackMode].label.toLowerCase()
          : "travel";
        Alert.alert(
          "Too Short",
          "You need to " + modeLabel + " at least 50 meters to log a trip.",
        );
      }
      return;
    }

    const mode = MODES[trackMode];
    const co2Saved = +(trackDistance * mode.co2PerKm).toFixed(2);
    const summary = {
      mode: trackMode,
      distance: +trackDistance.toFixed(2),
      duration: trackDuration,
      co2Saved,
      timestamp: Date.now(),
    };
    setSummaryData(summary);
    setShowSummary(true);
    setTracking(false);

    panelSlide.setValue(200);
    Animated.spring(panelSlide, {
      toValue: 0,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }).start();
  };

  const confirmStop = () => {
    Alert.alert("Stop Tracking?", "Your commute will be saved.", [
      { text: "Keep Going", style: "cancel" },
      { text: "Stop and Save", onPress: () => stopTracking(false) },
    ]);
  };

  // log the completed trip as a transport habit on the backend
  const saveTrip = async () => {
    if (!summaryData) return;
    setSavingHabit(true);
    try {
      const mode = MODES[summaryData.mode];
      await habitsAPI.logHabit({
        type: "transport",
        activity: mode.habit,
        value: summaryData.distance,
        verification: { method: "gps", gps_tracked: true },
      });

      const newStats = {
        distance: +(todayStats.distance + summaryData.distance).toFixed(2),
        co2: +(todayStats.co2 + summaryData.co2Saved).toFixed(2),
        trips: todayStats.trips + 1,
      };
      setTodayStats(newStats);
      await saveTodayStats(newStats);

      const matchingChallenges = checkRouteAgainstChallenges();
      if (matchingChallenges.length > 0) {
        const names = matchingChallenges
          .map((c) => '"' + c.title + '"')
          .join(", ");
        Alert.alert(
          "Trip Logged + Challenge Progress",
          "+" +
            summaryData.co2Saved +
            " kg CO2 saved\n\n" +
            "Your route passed near: " +
            names +
            "\n" +
            "Open the challenge to complete it with a photo!",
        );
      } else {
        Alert.alert(
          "Trip Logged",
          "+" +
            summaryData.co2Saved +
            " kg CO2 saved\nLogged as " +
            mode.label +
            " commute.",
        );
      }
    } catch (e) {
      Alert.alert("Error", "Could not save trip. Try again.");
    } finally {
      setSavingHabit(false);
      closeSummary();
    }
  };

  // check if route passes near any joined challenges
  const checkRouteAgainstChallenges = () => {
    if (routeCoords.length < 2) return [];
    const activeTransport = challenges.filter(
      (c) =>
        joinedIds.includes(c.id) &&
        !completedIds.includes(c.id) &&
        c.category === "transport",
    );
    const matched = [];
    for (const ch of activeTransport) {
      const radiusKm = (ch.distance_radius || 500) / 1000;
      for (const pt of routeCoords) {
        const dist = haversineKm(pt.latitude, pt.longitude, ch.lat, ch.lng);
        if (dist <= radiusKm * 2) {
          matched.push(ch);
          break;
        }
      }
    }
    return matched;
  };

  const closeSummary = () => {
    setShowSummary(false);
    setSummaryData(null);
    setTrackMode(null);
    setRouteCoords([]);
    setTrackDistance(0);
    setTrackDuration(0);
  };

  /* challenge handlers */
  const handleJoin = async (challenge) => {
    if (joinedIds.includes(challenge.id)) return;
    const updated = [...joinedIds, challenge.id];
    setJoinedIds(updated);
    await AsyncStorage.setItem("joined_challenges", JSON.stringify(updated));
  };

  const handleComplete = async (challengeId) => {
    if (!completedIds.includes(challengeId)) {
      const updated = [...completedIds, challengeId];
      setCompletedIds(updated);
      await AsyncStorage.setItem(
        "completed_challenges",
        JSON.stringify(updated),
      );
    }
  };

  /* computed */
  const co2Live = trackMode
    ? +(trackDistance * MODES[trackMode].co2PerKm).toFixed(2)
    : 0;

  // render
  return (
    <View style={st.container}>
      {/* map */}
      <MapView
        ref={mapRef}
        style={st.map}
        initialRegion={{
          latitude: 25.2,
          longitude: 55.3,
          latitudeDelta: 2,
          longitudeDelta: 2,
        }}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {/* Challenge pins (subtle dots) */}
        {challenges.map((c) => (
          <Marker
            key={c.id}
            coordinate={{ latitude: c.lat, longitude: c.lng }}
            onPress={() => {
              setSelectedChallenge(c);
              setModalVisible(true);
            }}
            tracksViewChanges={false}
          >
            <ChallengeDot done={completedIds.includes(c.id)} />
          </Marker>
        ))}

        {/* Completed challenge trail */}
        {challenges.filter((c) => completedIds.includes(c.id)).length >= 2 ? (
          <Polyline
            coordinates={challenges
              .filter((c) => completedIds.includes(c.id))
              .map((c) => ({ latitude: c.lat, longitude: c.lng }))}
            strokeColor="rgba(76,175,80,0.35)"
            strokeWidth={3}
            lineDashPattern={[8, 6]}
          />
        ) : null}

        {/* Live commute route */}
        {routeCoords.length >= 2 ? (
          <Polyline
            coordinates={routeCoords}
            strokeColor={trackMode ? MODES[trackMode].color : "#4CAF50"}
            strokeWidth={4}
          />
        ) : null}
      </MapView>

      {/* today stats bar */}
      {!tracking ? (
        <View style={st.todayBar}>
          <View style={st.todayStat}>
            <Text style={st.todayNum}>
              {todayStats.distance < 1
                ? Math.round(todayStats.distance * 1000) + "m"
                : todayStats.distance.toFixed(1) + "km"}
            </Text>
            <Text style={st.todayLabel}>{"distance"}</Text>
          </View>
          <View style={st.todayDivider} />
          <View style={st.todayStat}>
            <Text style={[st.todayNum, { color: "#2E7D32" }]}>
              {todayStats.co2 + "kg"}
            </Text>
            <Text style={st.todayLabel}>{"CO2 saved"}</Text>
          </View>
          <View style={st.todayDivider} />
          <View style={st.todayStat}>
            <Text style={[st.todayNum, { color: "#1565C0" }]}>
              {String(todayStats.trips)}
            </Text>
            <Text style={st.todayLabel}>{"trips"}</Text>
          </View>
          <TouchableOpacity
            style={st.gpsBtn}
            onPress={() => {
              if (!userLoc) return;
              mapRef.current?.animateToRegion(
                {
                  latitude: userLoc.lat,
                  longitude: userLoc.lng,
                  latitudeDelta: 0.08,
                  longitudeDelta: 0.08,
                },
                800,
              );
            }}
          >
            <Text style={st.gpsBtnText}>{"GPS"}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* live tracking panel */}
      {tracking ? (
        <View style={st.trackPanel}>
          <View style={st.trackHeader}>
            <Animated.View
              style={[st.trackPulse, { transform: [{ scale: pulseAnim }] }]}
            >
              <View
                style={[
                  st.trackPulseDot,
                  { backgroundColor: MODES[trackMode].color },
                ]}
              />
            </Animated.View>
            <View style={st.trackHeaderText}>
              <Text style={st.trackModeLabel}>
                {MODES[trackMode].label + " Commute"}
              </Text>
              <Text style={st.trackLive}>{"LIVE"}</Text>
            </View>
            <TouchableOpacity style={st.stopBtn} onPress={confirmStop}>
              <Text style={st.stopBtnText}>{"STOP"}</Text>
            </TouchableOpacity>
          </View>
          <View style={st.trackStats}>
            <View style={st.trackStatItem}>
              <Text style={st.trackStatNum}>
                {trackDistance < 1
                  ? Math.round(trackDistance * 1000) + "m"
                  : trackDistance.toFixed(2) + "km"}
              </Text>
              <Text style={st.trackStatLabel}>{"Distance"}</Text>
            </View>
            <View style={st.trackStatItem}>
              <Text style={st.trackStatNum}>{formatTime(trackDuration)}</Text>
              <Text style={st.trackStatLabel}>{"Time"}</Text>
            </View>
            <View style={st.trackStatItem}>
              <Text style={[st.trackStatNum, { color: "#2E7D32" }]}>
                {co2Live + "kg"}
              </Text>
              <Text style={st.trackStatLabel}>{"CO2 Saved"}</Text>
            </View>
          </View>
        </View>
      ) : null}

      {/* mode picker */}
      {showModePicker ? (
        <View style={st.modeOverlay}>
          <View style={st.modeSheet}>
            <Text style={st.modeTitle}>{"How are you commuting?"}</Text>
            <View style={st.modeGrid}>
              {MODE_KEYS.map((key) => {
                const m = MODES[key];
                return (
                  <TouchableOpacity
                    key={key}
                    style={[st.modeCard, { borderColor: m.color }]}
                    onPress={() => startTracking(key)}
                  >
                    <View
                      style={[st.modeIcon, { backgroundColor: m.color + "22" }]}
                    >
                      <Text style={[st.modeIconText, { color: m.color }]}>
                        {m.label.charAt(0)}
                      </Text>
                    </View>
                    <Text style={st.modeLabel}>{m.label}</Text>
                    <Text style={st.modeSaves}>
                      {m.co2PerKm * 10 > 1
                        ? (m.co2PerKm * 10).toFixed(1)
                        : (m.co2PerKm * 10).toFixed(1)}{" "}
                      {"kg/10km"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity
              style={st.modeCancelBtn}
              onPress={() => setShowModePicker(false)}
            >
              <Text style={st.modeCancelText}>{"Cancel"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* start button (when idle) */}
      {!tracking && !showModePicker && !showSummary ? (
        <View style={st.bottomArea}>
          <TouchableOpacity
            style={st.startBtn}
            onPress={() => setShowModePicker(true)}
            activeOpacity={0.85}
          >
            <Text style={st.startBtnText}>{"Start Green Commute"}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={st.challengeLink}
            onPress={() => navigation.navigate("ChallengesList")}
          >
            <Text style={st.challengeLinkText}>{"View All Challenges"}</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* trip summary */}
      {showSummary && summaryData ? (
        <View style={st.modeOverlay}>
          <Animated.View
            style={[
              st.summarySheet,
              { transform: [{ translateY: panelSlide }] },
            ]}
          >
            <Text style={st.summaryTitle}>{"Trip Complete"}</Text>
            <View
              style={[
                st.summaryModeBadge,
                { backgroundColor: MODES[summaryData.mode].color },
              ]}
            >
              <Text style={st.summaryModeText}>
                {MODES[summaryData.mode].label}
              </Text>
            </View>
            <View style={st.summaryStatsRow}>
              <View style={st.summaryStatBox}>
                <Text style={st.summaryStatNum}>
                  {summaryData.distance < 1
                    ? Math.round(summaryData.distance * 1000) + "m"
                    : summaryData.distance.toFixed(2) + "km"}
                </Text>
                <Text style={st.summaryStatLabel}>{"Distance"}</Text>
              </View>
              <View style={st.summaryStatBox}>
                <Text style={st.summaryStatNum}>
                  {formatTime(summaryData.duration)}
                </Text>
                <Text style={st.summaryStatLabel}>{"Duration"}</Text>
              </View>
              <View style={st.summaryStatBox}>
                <Text style={[st.summaryStatNum, { color: "#2E7D32" }]}>
                  {summaryData.co2Saved + "kg"}
                </Text>
                <Text style={st.summaryStatLabel}>{"CO2 Saved"}</Text>
              </View>
            </View>
            <View style={st.summaryImpact}>
              <Text style={st.summaryImpactText}>
                {"That's like keeping " +
                  Math.max(1, Math.round(summaryData.co2Saved * 5)) +
                  " lights off for a day"}
              </Text>
            </View>
            <TouchableOpacity
              style={st.saveBtn}
              onPress={saveTrip}
              disabled={savingHabit}
            >
              {savingHabit ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={st.saveBtnText}>{"Save Trip"}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={st.discardBtn} onPress={closeSummary}>
              <Text style={st.discardBtnText}>{"Discard"}</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      ) : null}

      {/* challenge detail modal (reused) */}
      <ChallengeDetailModal
        visible={modalVisible}
        challenge={selectedChallenge}
        isCompleted={
          selectedChallenge
            ? completedIds.includes(selectedChallenge.id)
            : false
        }
        isJoined={
          selectedChallenge ? joinedIds.includes(selectedChallenge.id) : false
        }
        onClose={() => {
          setModalVisible(false);
          setSelectedChallenge(null);
        }}
        onJoin={handleJoin}
        onMarkComplete={handleComplete}
      />

      {/* loading */}
      {!locReady ? (
        <View style={st.fullLoader}>
          <ActivityIndicator size="large" color="#4CAF50" />
          <Text style={st.fullLoaderText}>{"Getting your location..."}</Text>
        </View>
      ) : null}
    </View>
  );
}

// styles
const st = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },

  /* Challenge dot */
  chalDot: {
    width: rs(12),
    height: rs(12),
    borderRadius: rs(6),
    backgroundColor: "rgba(76,175,80,0.5)",
    borderWidth: 1.5,
    borderColor: "#4CAF50",
  },
  chalDotDone: {
    backgroundColor: "rgba(76,175,80,0.9)",
    borderColor: "#1B5E20",
  },

  /* Today stats bar */
  todayBar: {
    position: "absolute",
    top: rs(50),
    left: rs(14),
    right: rs(14),
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: rs(16),
    padding: rs(12),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 5,
  },
  todayStat: { flex: 1, alignItems: "center" },
  todayNum: {
    fontSize: rs(16),
    fontWeight: "800",
    color: "#333",
  },
  todayLabel: {
    fontSize: rs(10),
    color: "#999",
    marginTop: rs(1),
  },
  todayDivider: {
    width: 1,
    height: rs(28),
    backgroundColor: "#E0E0E0",
  },
  gpsBtn: {
    width: rs(36),
    height: rs(36),
    borderRadius: rs(18),
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: rs(8),
  },
  gpsBtnText: {
    fontSize: rs(10),
    fontWeight: "800",
    color: "#2E7D32",
  },

  /* Live tracking panel */
  trackPanel: {
    position: "absolute",
    top: rs(50),
    left: rs(14),
    right: rs(14),
    backgroundColor: "#FFFFFF",
    borderRadius: rs(18),
    padding: rs(14),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  trackHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: rs(12),
  },
  trackPulse: {
    width: rs(32),
    height: rs(32),
    borderRadius: rs(16),
    backgroundColor: "#F5F5F5",
    justifyContent: "center",
    alignItems: "center",
    marginRight: rs(10),
  },
  trackPulseDot: {
    width: rs(14),
    height: rs(14),
    borderRadius: rs(7),
  },
  trackHeaderText: { flex: 1 },
  trackModeLabel: {
    fontSize: rs(15),
    fontWeight: "700",
    color: "#333",
  },
  trackLive: {
    fontSize: rs(10),
    fontWeight: "800",
    color: "#F44336",
    letterSpacing: 1,
  },
  stopBtn: {
    backgroundColor: "#F44336",
    borderRadius: rs(10),
    paddingHorizontal: rs(16),
    paddingVertical: rs(8),
  },
  stopBtnText: {
    fontSize: rs(12),
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 0.5,
  },
  trackStats: {
    flexDirection: "row",
    backgroundColor: "#FAFAFA",
    borderRadius: rs(14),
    padding: rs(12),
  },
  trackStatItem: { flex: 1, alignItems: "center" },
  trackStatNum: {
    fontSize: rs(18),
    fontWeight: "800",
    color: "#333",
  },
  trackStatLabel: {
    fontSize: rs(10),
    color: "#999",
    marginTop: rs(2),
  },

  /* Mode picker */
  modeOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modeSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: rs(24),
    borderTopRightRadius: rs(24),
    padding: rs(24),
    paddingBottom: rs(36),
  },
  modeTitle: {
    fontSize: rs(18),
    fontWeight: "800",
    color: "#333",
    textAlign: "center",
    marginBottom: rs(20),
  },
  modeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: rs(12),
    justifyContent: "center",
  },
  modeCard: {
    width: (width - rs(84)) / 2,
    backgroundColor: "#FAFAFA",
    borderRadius: rs(16),
    padding: rs(16),
    alignItems: "center",
    borderWidth: 2,
  },
  modeIcon: {
    width: rs(48),
    height: rs(48),
    borderRadius: rs(24),
    justifyContent: "center",
    alignItems: "center",
    marginBottom: rs(8),
  },
  modeIconText: {
    fontSize: rs(20),
    fontWeight: "800",
  },
  modeLabel: {
    fontSize: rs(14),
    fontWeight: "700",
    color: "#333",
    marginBottom: rs(4),
  },
  modeSaves: {
    fontSize: rs(11),
    color: "#888",
  },
  modeCancelBtn: {
    marginTop: rs(16),
    alignItems: "center",
    paddingVertical: rs(12),
  },
  modeCancelText: {
    fontSize: rs(14),
    color: "#999",
    fontWeight: "500",
  },

  /* Start button */
  bottomArea: {
    position: "absolute",
    bottom: rs(30),
    left: rs(20),
    right: rs(20),
    alignItems: "center",
  },
  startBtn: {
    backgroundColor: "#2E7D32",
    borderRadius: rs(28),
    paddingVertical: rs(16),
    paddingHorizontal: rs(40),
    width: "100%",
    alignItems: "center",
    shadowColor: "#2E7D32",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  startBtnText: {
    fontSize: rs(17),
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 0.5,
  },
  challengeLink: {
    marginTop: rs(12),
    paddingVertical: rs(8),
  },
  challengeLinkText: {
    fontSize: rs(13),
    color: "#4CAF50",
    fontWeight: "600",
  },

  /* Trip summary */
  summarySheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: rs(24),
    borderTopRightRadius: rs(24),
    padding: rs(24),
    paddingBottom: rs(36),
    alignItems: "center",
  },
  summaryTitle: {
    fontSize: rs(22),
    fontWeight: "800",
    color: "#1B5E20",
    marginBottom: rs(12),
  },
  summaryModeBadge: {
    borderRadius: rs(20),
    paddingHorizontal: rs(16),
    paddingVertical: rs(6),
    marginBottom: rs(20),
  },
  summaryModeText: {
    fontSize: rs(13),
    fontWeight: "700",
    color: "#FFFFFF",
  },
  summaryStatsRow: {
    flexDirection: "row",
    gap: rs(10),
    marginBottom: rs(16),
    width: "100%",
  },
  summaryStatBox: {
    flex: 1,
    backgroundColor: "#FAFAFA",
    borderRadius: rs(14),
    padding: rs(14),
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#EEE",
  },
  summaryStatNum: {
    fontSize: rs(18),
    fontWeight: "800",
    color: "#333",
    marginBottom: rs(2),
  },
  summaryStatLabel: {
    fontSize: rs(10),
    color: "#999",
    fontWeight: "600",
  },
  summaryImpact: {
    backgroundColor: "#E8F5E9",
    borderRadius: rs(12),
    padding: rs(14),
    width: "100%",
    alignItems: "center",
    marginBottom: rs(20),
  },
  summaryImpactText: {
    fontSize: rs(13),
    color: "#2E7D32",
    fontWeight: "600",
    textAlign: "center",
    lineHeight: rs(18),
  },
  saveBtn: {
    backgroundColor: "#2E7D32",
    borderRadius: rs(14),
    paddingVertical: rs(15),
    width: "100%",
    alignItems: "center",
    marginBottom: rs(10),
  },
  saveBtnText: {
    fontSize: rs(16),
    fontWeight: "700",
    color: "#FFFFFF",
  },
  discardBtn: {
    paddingVertical: rs(10),
  },
  discardBtnText: {
    fontSize: rs(14),
    color: "#999",
    fontWeight: "500",
  },

  /* Full loader */
  fullLoader: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.88)",
    justifyContent: "center",
    alignItems: "center",
  },
  fullLoaderText: {
    marginTop: rs(12),
    fontSize: rs(14),
    color: "#4CAF50",
    fontWeight: "600",
  },
});
