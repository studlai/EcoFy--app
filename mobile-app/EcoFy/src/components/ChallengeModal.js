// ChallengeModal.js
// alternate challenge interaction modal used from the map screen
// goes through phases: detail > tracking > arrived > photo > submitting > success
// uses gps to verify the user traveled to the challenge location
// calculates co2 saved based on distance walked vs driving

import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  Share,
} from "react-native";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import {
  scale as rs,
  SCREEN_WIDTH as width,
  SCREEN_HEIGHT as height,
} from "../utils/responsive";
import { API_BASE_URL } from "../config/api";

// the modal goes through these phases in order
const PHASE = {
  DETAIL: "detail",
  TRACKING: "tracking",
  ARRIVED: "arrived",
  PHOTO: "photo",
  SUBMITTING: "submitting",
  SUCCESS: "success",
};

function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function ConfettiPiece({ color, delay }) {
  const translateY = useRef(new Animated.Value(-20)).current;
  const translateX = useRef(new Animated.Value(Math.random() * width)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: height,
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
        left: 0,
        width: 10,
        height: 10,
        borderRadius: 2,
        backgroundColor: color,
        transform: [{ translateX }, { translateY }, { rotate: spin }],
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
  const pieces = Array.from({ length: 30 }, (_, i) => ({
    id: i,
    color: colors[i % colors.length],
    delay: i * 80,
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((p) => (
        <ConfettiPiece key={p.id} color={p.color} delay={p.delay} />
      ))}
    </View>
  );
}

export default function ChallengeModal({
  visible,
  challenge,
  onClose,
  onCompleted,
}) {
  const [phase, setPhase] = useState(PHASE.DETAIL);
  const [userLocation, setUserLocation] = useState(null);
  const [distance, setDistance] = useState(null);
  const [locationError, setLocationError] = useState("");
  const [photoUri, setPhotoUri] = useState(null);
  const [trackingInterval, setTrackingInterval] = useState(null);
  const [result, setResult] = useState(null);
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (!visible) {
      resetModal();
    }
  }, [visible]);

  useEffect(() => {
    if (phase === PHASE.SUCCESS) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 80,
        useNativeDriver: true,
      }).start();
    }
  }, [phase]);

  const resetModal = () => {
    if (trackingInterval) {
      clearInterval(trackingInterval);
      setTrackingInterval(null);
    }
    setPhase(PHASE.DETAIL);
    setUserLocation(null);
    setDistance(null);
    setLocationError("");
    setPhotoUri(null);
    setResult(null);
    scaleAnim.setValue(0.8);
  };

  const handleClose = () => {
    if (phase === PHASE.TRACKING) {
      Alert.alert(
        "Cancel Challenge?",
        "Are you sure you want to stop tracking?",
        [
          { text: "Keep Going", style: "cancel" },
          {
            text: "Cancel",
            style: "destructive",
            onPress: () => {
              resetModal();
              onClose();
            },
          },
        ],
      );
    } else {
      resetModal();
      onClose();
    }
  };

  const startChallenge = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Location Required",
        "EcoFy needs your location to verify you reached the challenge spot.",
      );
      return;
    }

    setPhase(PHASE.TRACKING);
    setLocationError("");

    const interval = setInterval(async () => {
      try {
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        const { latitude, longitude } = loc.coords;
        setUserLocation({ latitude, longitude });

        if (challenge.latitude && challenge.longitude) {
          const dist = calculateDistanceKm(
            latitude,
            longitude,
            parseFloat(challenge.latitude),
            parseFloat(challenge.longitude),
          );
          setDistance(dist);

          if (dist < 0.15) {
            clearInterval(interval);
            setTrackingInterval(null);
            setPhase(PHASE.ARRIVED);
          }
        }
      } catch {
        setLocationError(
          "Having trouble reading your location. Make sure GPS is on.",
        );
      }
    }, 5000);

    setTrackingInterval(interval);
  };

  const skipToArrived = () => {
    if (trackingInterval) {
      clearInterval(trackingInterval);
      setTrackingInterval(null);
    }
    setPhase(PHASE.ARRIVED);
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      proceedWithoutPhoto();
      return;
    }

    const pickerResult = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      allowsEditing: false,
    });

    if (!pickerResult.canceled && pickerResult.assets?.length > 0) {
      setPhotoUri(pickerResult.assets[0].uri);
      submitCompletion(pickerResult.assets[0].uri);
    }
  };

  const proceedWithoutPhoto = () => {
    submitCompletion(null);
  };

  const submitCompletion = async (photo) => {
    setPhase(PHASE.SUBMITTING);
    try {
      const token = await AsyncStorage.getItem("authToken");
      const response = await axios.post(
        `${API_BASE_URL}/challenges/complete`,
        {
          challenge_id: challenge.id,
          gps_data: userLocation
            ? { ...userLocation, distance_km: distance }
            : null,
          photo_url: photo || null,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      setResult(response.data);
      setPhase(PHASE.SUCCESS);
      onCompleted(challenge.id);
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        "Something went wrong. Please try again.";

      if (msg.includes("already completed")) {
        Alert.alert("Already Done!", "You already completed this challenge.");
        handleClose();
      } else {
        Alert.alert("Submission Failed", msg);
        setPhase(PHASE.ARRIVED);
      }
    }
  };

  const shareChallenge = async () => {
    try {
      await Share.share({
        message: `I just completed the "${challenge?.name}" eco-challenge on EcoFy and earned ${result?.tokens_earned} tokens! 🌿 Join me in making the UAE greener. #EcoFy #Sustainability`,
      });
    } catch {}
  };

  if (!challenge) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        {phase === PHASE.SUCCESS && <Confetti />}

        <View style={styles.topBar}>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {phase === PHASE.DETAIL && (
            <DetailView challenge={challenge} onStart={startChallenge} />
          )}

          {phase === PHASE.TRACKING && (
            <TrackingView
              challenge={challenge}
              distance={distance}
              locationError={locationError}
              onSkip={skipToArrived}
            />
          )}

          {phase === PHASE.ARRIVED && (
            <ArrivedView
              challenge={challenge}
              onTakePhoto={() => setPhase(PHASE.PHOTO)}
              onSkipPhoto={proceedWithoutPhoto}
            />
          )}

          {phase === PHASE.PHOTO && (
            <PhotoView onTakePhoto={takePhoto} onSkip={proceedWithoutPhoto} />
          )}

          {phase === PHASE.SUBMITTING && (
            <View style={styles.centeredSection}>
              <ActivityIndicator size="large" color="#4CAF50" />
              <Text style={styles.submittingText}>
                Saving your achievement...
              </Text>
            </View>
          )}

          {phase === PHASE.SUCCESS && (
            <SuccessView
              challenge={challenge}
              result={result}
              scaleAnim={scaleAnim}
              onShare={shareChallenge}
              onDone={handleClose}
            />
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

function DetailView({ challenge, onStart }) {
  const DIFFICULTY_COLORS = {
    easy: "#4CAF50",
    medium: "#FF9800",
    hard: "#F44336",
  };

  return (
    <View style={styles.section}>
      <View style={styles.challengeIconContainer}>
        <Text style={styles.challengeIconEmoji}>🌿</Text>
      </View>

      <View
        style={[
          styles.difficultyBadge,
          {
            backgroundColor: DIFFICULTY_COLORS[challenge.difficulty] || "#888",
          },
        ]}
      >
        <Text style={styles.difficultyText}>
          {challenge.difficulty?.toUpperCase()}
        </Text>
      </View>

      <Text style={styles.modalTitle}>{challenge.name}</Text>
      <Text style={styles.modalDescription}>{challenge.description}</Text>

      <View style={styles.rewardCard}>
        <Text style={styles.rewardCardTitle}>Your Rewards</Text>
        <View style={styles.rewardRow}>
          <View style={styles.rewardBlock}>
            <Text style={styles.rewardBig}>🪙 {challenge.tokens_reward}</Text>
            <Text style={styles.rewardLabel}>Eco Tokens</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.rewardBlock}>
            <Text style={styles.rewardBig}>⭐ {challenge.points_reward}</Text>
            <Text style={styles.rewardLabel}>Points</Text>
          </View>
        </View>
      </View>

      <View style={styles.infoRow}>
        <Text style={styles.infoItem}>
          ⏱️ {challenge.estimated_minutes} min estimated
        </Text>
        {challenge.latitude && (
          <Text style={styles.infoItem}>📍 Location-based</Text>
        )}
      </View>

      <TouchableOpacity style={styles.primaryButton} onPress={onStart}>
        <Text style={styles.primaryButtonText}>Start Challenge 🚀</Text>
      </TouchableOpacity>
    </View>
  );
}

function TrackingView({ challenge, distance, locationError, onSkip }) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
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
  }, []);

  const distanceText =
    distance !== null
      ? distance < 1
        ? `${Math.round(distance * 1000)} meters away`
        : `${distance.toFixed(2)} km away`
      : "Getting your location...";

  return (
    <View style={styles.section}>
      <Text style={styles.trackingTitle}>🗺️ Navigate to the Challenge</Text>
      <Text style={styles.challengeNameSmall}>{challenge.name}</Text>

      <Animated.View
        style={[styles.pingCircle, { transform: [{ scale: pulseAnim }] }]}
      >
        <Text style={styles.pingEmoji}>📍</Text>
      </Animated.View>

      <Text style={styles.distanceText}>{distanceText}</Text>

      {locationError ? (
        <Text style={styles.errorText}>{locationError}</Text>
      ) : (
        <Text style={styles.trackingHint}>
          Your location updates every 5 seconds.
        </Text>
      )}

      {challenge.latitude && challenge.longitude && (
        <View style={styles.targetBox}>
          <Text style={styles.targetLabel}>Challenge Location</Text>
          <Text style={styles.targetCoords}>
            {parseFloat(challenge.latitude).toFixed(4)}°N,{" "}
            {parseFloat(challenge.longitude).toFixed(4)}°E
          </Text>
          <Text style={styles.targetHint}>
            Arrive within 150 meters to complete.
          </Text>
        </View>
      )}

      <TouchableOpacity style={styles.secondaryButton} onPress={onSkip}>
        <Text style={styles.secondaryButtonText}>
          I've Arrived. Mark Complete
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function ArrivedView({ challenge, onTakePhoto, onSkipPhoto }) {
  return (
    <View style={styles.section}>
      <Text style={styles.arrivedEmoji}>🎯</Text>
      <Text style={styles.arrivedTitle}>You Made It!</Text>
      <Text style={styles.arrivedSubtitle}>
        You've arrived at "{challenge.name}". Want to take a photo as proof?
      </Text>

      <TouchableOpacity style={styles.primaryButton} onPress={onTakePhoto}>
        <Text style={styles.primaryButtonText}>📷 Take Verification Photo</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.secondaryButton} onPress={onSkipPhoto}>
        <Text style={styles.secondaryButtonText}>Skip Photo & Complete</Text>
      </TouchableOpacity>
    </View>
  );
}

function PhotoView({ onTakePhoto, onSkip }) {
  return (
    <View style={styles.section}>
      <Text style={styles.photoEmoji}>📸</Text>
      <Text style={styles.photoTitle}>Take a Photo</Text>
      <Text style={styles.photoSubtitle}>
        Snap a photo at the challenge location to verify your completion and
        earn bonus trust points.
      </Text>

      <TouchableOpacity style={styles.primaryButton} onPress={onTakePhoto}>
        <Text style={styles.primaryButtonText}>Open Camera</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.secondaryButton} onPress={onSkip}>
        <Text style={styles.secondaryButtonText}>
          Skip & Complete Without Photo
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function SuccessView({ challenge, result, scaleAnim, onShare, onDone }) {
  return (
    <Animated.View
      style={[styles.section, { transform: [{ scale: scaleAnim }] }]}
    >
      <Text style={styles.successEmoji}>🎉</Text>
      <Text style={styles.successTitle}>Challenge Complete!</Text>
      <Text style={styles.successChallengeTitle}>{challenge.name}</Text>

      <View style={styles.successRewardCard}>
        <Text style={styles.successRewardTitle}>You Earned</Text>
        <View style={styles.rewardRow}>
          <View style={styles.rewardBlock}>
            <Text style={styles.successRewardBig}>
              🪙 +{result?.tokens_earned}
            </Text>
            <Text style={styles.rewardLabel}>Tokens</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.rewardBlock}>
            <Text style={styles.successRewardBig}>
              ⭐ +{result?.points_earned}
            </Text>
            <Text style={styles.rewardLabel}>Points</Text>
          </View>
        </View>
        {result?.new_totals && (
          <Text style={styles.successTotalText}>
            Total: {result.new_totals.eco_tokens} tokens ·{" "}
            {result.new_totals.eco_points} pts
          </Text>
        )}
      </View>

      <TouchableOpacity style={styles.shareButton} onPress={onShare}>
        <Text style={styles.shareButtonText}>📤 Share Your Achievement</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.doneButton} onPress={onDone}>
        <Text style={styles.doneButtonText}>Back to Challenges</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F1F8E9",
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    alignItems: "flex-end",
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
  },
  closeButtonText: {
    fontSize: 16,
    color: "#2E7D32",
    fontWeight: "700",
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  section: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  challengeIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#C8E6C9",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  challengeIconEmoji: {
    fontSize: 36,
  },
  difficultyBadge: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 14,
  },
  difficultyText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1B5E20",
    textAlign: "center",
    marginBottom: 10,
  },
  modalDescription: {
    fontSize: 14,
    color: "#555",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 24,
  },
  rewardCard: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    marginBottom: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 2,
  },
  rewardCardTitle: {
    fontSize: 13,
    color: "#888",
    fontWeight: "600",
    marginBottom: 12,
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  rewardRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  rewardBlock: {
    alignItems: "center",
    flex: 1,
  },
  rewardBig: {
    fontSize: 20,
    fontWeight: "800",
    color: "#2E7D32",
    marginBottom: 4,
  },
  rewardLabel: {
    fontSize: 12,
    color: "#888",
  },
  divider: {
    width: 1,
    height: 40,
    backgroundColor: "#E0E0E0",
  },
  infoRow: {
    flexDirection: "row",
    gap: 20,
    marginBottom: 24,
  },
  infoItem: {
    fontSize: 13,
    color: "#666",
  },
  primaryButton: {
    width: "100%",
    backgroundColor: "#2E7D32",
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginBottom: 12,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    width: "100%",
    backgroundColor: "transparent",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#2E7D32",
  },
  secondaryButtonText: {
    color: "#2E7D32",
    fontSize: 14,
    fontWeight: "600",
  },
  trackingTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1B5E20",
    textAlign: "center",
    marginBottom: 6,
  },
  challengeNameSmall: {
    fontSize: 14,
    color: "#666",
    marginBottom: 30,
    textAlign: "center",
  },
  pingCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#C8E6C9",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  pingEmoji: {
    fontSize: 44,
  },
  distanceText: {
    fontSize: 20,
    fontWeight: "800",
    color: "#2E7D32",
    textAlign: "center",
    marginBottom: 8,
  },
  trackingHint: {
    fontSize: 13,
    color: "#888",
    textAlign: "center",
    marginBottom: 24,
  },
  errorText: {
    fontSize: 13,
    color: "#F44336",
    textAlign: "center",
    marginBottom: 24,
  },
  targetBox: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    alignItems: "center",
  },
  targetLabel: {
    fontSize: 12,
    color: "#888",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 6,
  },
  targetCoords: {
    fontSize: 14,
    fontWeight: "700",
    color: "#333",
    marginBottom: 4,
  },
  targetHint: {
    fontSize: 12,
    color: "#aaa",
  },
  arrivedEmoji: {
    fontSize: 70,
    marginBottom: 16,
    marginTop: 20,
  },
  arrivedTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#1B5E20",
    marginBottom: 10,
  },
  arrivedSubtitle: {
    fontSize: 14,
    color: "#555",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 32,
  },
  photoEmoji: {
    fontSize: 70,
    marginBottom: 16,
    marginTop: 20,
  },
  photoTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#1B5E20",
    marginBottom: 10,
  },
  photoSubtitle: {
    fontSize: 14,
    color: "#555",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 32,
  },
  centeredSection: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
    paddingTop: 100,
  },
  submittingText: {
    fontSize: 15,
    color: "#555",
  },
  successEmoji: {
    fontSize: 80,
    marginBottom: 16,
    marginTop: 10,
  },
  successTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1B5E20",
    marginBottom: 6,
  },
  successChallengeTitle: {
    fontSize: 15,
    color: "#666",
    marginBottom: 24,
    textAlign: "center",
  },
  successRewardCard: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  successRewardTitle: {
    fontSize: 12,
    color: "#888",
    textTransform: "uppercase",
    letterSpacing: 1,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 14,
  },
  successRewardBig: {
    fontSize: 22,
    fontWeight: "800",
    color: "#2E7D32",
    marginBottom: 4,
  },
  successTotalText: {
    marginTop: 14,
    fontSize: 13,
    color: "#aaa",
    textAlign: "center",
  },
  shareButton: {
    width: "100%",
    backgroundColor: "#1976D2",
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    marginBottom: 12,
  },
  shareButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
  doneButton: {
    width: "100%",
    backgroundColor: "#2E7D32",
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  doneButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
});
