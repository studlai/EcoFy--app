// ChallengesListScreen.js
// shows eco challenges organized by uae emirate quests (dubai, abu dhabi, sharjah, etc)
// each emirate has a themed quest with progress tracking
// users can join challenges, complete them with gps verification, and earn tokens
// uses a detail modal for challenge interaction (join, track, submit proof)

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Animated,
  StatusBar,
  RefreshControl,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api from "../services/api";
import storage from "../utils/storage";
import { scale as rs } from "../utils/responsive";
import ChallengeDetailModal from "../components/ChallengeDetailModal";

// each emirate has a themed quest with unique color scheme and tagline
const QUESTS = [
  {
    theme: "The Grid Breaker",
    emirate: "Dubai",
    color: "#E91E63",
    bg: "#FCE4EC",
    tagline: "Break free from the car-dependent grid",
  },
  {
    theme: "The Pioneer Protocol",
    emirate: "Abu Dhabi",
    color: "#9C27B0",
    bg: "#F3E5F5",
    tagline: "Test the future of sustainable cities",
  },
  {
    theme: "The Heritage Circuit",
    emirate: "Sharjah",
    color: "#FF9800",
    bg: "#FFF3E0",
    tagline: "Protect culture, protect the planet",
  },
  {
    theme: "The Compact Sprint",
    emirate: "Ajman",
    color: "#00BCD4",
    bg: "#E0F7FA",
    tagline: "Prove you don't need a car here",
  },
  {
    theme: "The Altitude Challenge",
    emirate: "RAK",
    color: "#795548",
    bg: "#EFEBE9",
    tagline: "Earn your tokens the hard way",
  },
  {
    theme: "The Ocean Protocol",
    emirate: "Fujairah",
    color: "#0288D1",
    bg: "#E1F5FE",
    tagline: "Protect the open ocean",
  },
  {
    theme: "The Quiet Revolution",
    emirate: "UAQ",
    color: "#607D8B",
    bg: "#ECEFF1",
    tagline: "Small actions, big impact",
  },
];

const DIFF_COLORS = {
  easy: "#4CAF50",
  medium: "#FF9800",
  hard: "#F44336",
};

function ProgressRing({ done, total, color, size }) {
  const pct = total > 0 ? done / total : 0;
  const sz = size || rs(48);
  return (
    <View
      style={[
        sty.ring,
        {
          width: sz,
          height: sz,
          borderRadius: sz / 2,
          borderColor: pct >= 1 ? color : color + "33",
          backgroundColor: pct >= 1 ? color + "15" : "#FAFAFA",
        },
      ]}
    >
      <Text style={[sty.ringText, { color: pct >= 1 ? color : "#666" }]}>
        {done + "/" + total}
      </Text>
    </View>
  );
}

function ChallengeRow({ item, status, onPress }) {
  const diffColor = DIFF_COLORS[item.difficulty] || "#4CAF50";
  return (
    <TouchableOpacity
      style={[
        sty.chalRow,
        status === "completed" ? sty.chalRowDone : null,
        status === "joined" ? sty.chalRowActive : null,
      ]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={sty.chalLeft}>
        {status === "completed" ? (
          <View style={sty.chalCheck}>
            <Text style={sty.chalCheckText}>{"V"}</Text>
          </View>
        ) : (
          <View style={[sty.chalDot, { backgroundColor: diffColor }]} />
        )}
        <View style={sty.chalInfo}>
          <Text
            style={[
              sty.chalTitle,
              status === "completed" ? sty.chalTitleDone : null,
            ]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text style={sty.chalMeta}>
            {item.tokens +
              " tk  |  " +
              item.carbon_saved +
              "kg CO2  |  " +
              (item.difficulty === "easy"
                ? "Easy"
                : item.difficulty === "medium"
                  ? "Med"
                  : "Hard")}
          </Text>
        </View>
      </View>
      {status === "joined" ? (
        <View style={sty.activeBadge}>
          <Text style={sty.activeBadgeText}>{"Active"}</Text>
        </View>
      ) : null}
      <Text style={sty.chalArrow}>{">"}</Text>
    </TouchableOpacity>
  );
}

// main challenges screen, groups challenges by UAE emirate theme
export default function ChallengesListScreen({ navigation }) {
  const [allChallenges, setAllChallenges] = useState([]);
  const [completedIds, setCompletedIds] = useState([]);
  const [joinedIds, setJoinedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedTheme, setExpandedTheme] = useState(null);

  // Modal
  const [selectedChallenge, setSelectedChallenge] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);

  // Animations per quest card
  const animRefs = useRef({});
  const getAnim = (theme) => {
    if (!animRefs.current[theme]) {
      animRefs.current[theme] = new Animated.Value(0);
    }
    return animRefs.current[theme];
  };

  const fetchChallenges = useCallback(async () => {
    try {
      const res = await api.get("/challenges");
      if (res.data && res.data.success && Array.isArray(res.data.challenges)) {
        setAllChallenges(res.data.challenges);
      }
    } catch (e) {
      /* silent */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const comp = await AsyncStorage.getItem("completed_challenges");
      if (comp) setCompletedIds(JSON.parse(comp));
      const joined = await AsyncStorage.getItem("joined_challenges");
      if (joined) setJoinedIds(JSON.parse(joined));
      await fetchChallenges();
    })();
  }, [fetchChallenges]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchChallenges();
  }, [fetchChallenges]);

  // group challenges by their theme for the quest cards
  const grouped = {};
  allChallenges.forEach((c) => {
    const key = c.theme || "Other";
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(c);
  });

  const getStatus = (id) => {
    if (completedIds.includes(id)) return "completed";
    if (joinedIds.includes(id)) return "joined";
    return "available";
  };

  const totalCompleted = completedIds.length;
  const totalCO2 = allChallenges
    .filter((c) => completedIds.includes(c.id))
    .reduce((sum, c) => sum + c.carbon_saved, 0);
  const totalTokens = allChallenges
    .filter((c) => completedIds.includes(c.id))
    .reduce((sum, c) => sum + c.tokens, 0);
  const champCount = QUESTS.filter((q) => {
    const items = grouped[q.theme] || [];
    return items.length > 0 && items.every((c) => completedIds.includes(c.id));
  }).length;

  const toggleExpand = (theme) => {
    const anim = getAnim(theme);
    if (expandedTheme === theme) {
      Animated.timing(anim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: false,
      }).start(() => setExpandedTheme(null));
    } else {
      if (expandedTheme) {
        const prevAnim = getAnim(expandedTheme);
        prevAnim.setValue(0);
      }
      setExpandedTheme(theme);
      Animated.timing(anim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: false,
      }).start();
    }
  };

  // persist joined state locally so it survives app restarts
  const joinChallenge = async (c) => {
    if (joinedIds.includes(c.id)) {
      Alert.alert("Already Joined", "You already joined this!");
      return;
    }
    const updated = [...joinedIds, c.id];
    setJoinedIds(updated);
    await AsyncStorage.setItem("joined_challenges", JSON.stringify(updated));
    Alert.alert(
      "Challenge Joined!",
      '"' + c.title + '"\n\nTap it again to start navigating and complete it.',
    );
  };

  // move from joined to completed, update both lists
  const handleMarkComplete = async (id) => {
    const updated = [...completedIds, id];
    setCompletedIds(updated);
    const updatedJoined = joinedIds.filter((j) => j !== id);
    setJoinedIds(updatedJoined);
    await AsyncStorage.setItem(
      "joined_challenges",
      JSON.stringify(updatedJoined),
    );
  };

  const homeChallenges = allChallenges.filter((c) => c.home_challenge);
  const crossChallenges = (grouped["Cross-Emirates"] || []).filter(
    (c) => !c.home_challenge,
  );

  if (loading) {
    return (
      <SafeAreaView style={sty.container} edges={["top"]}>
        <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />
        <View style={sty.header}>
          <Text style={sty.headerTitle}>{"Eco Quests"}</Text>
        </View>
        <View style={sty.center}>
          <ActivityIndicator size="large" color="#2E7D32" />
          <Text style={sty.loadingText}>{"Loading quests..."}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={sty.container} edges={["top"]}>
      <StatusBar barStyle="light-content" backgroundColor="#1B5E20" />
      <View style={sty.header}>
        <View style={{ flex: 1 }}>
          <Text style={sty.headerTitle}>{"Eco Quests"}</Text>
          <Text style={sty.headerSub}>
            {totalCompleted + "/" + allChallenges.length + " completed"}
          </Text>
        </View>
        <TouchableOpacity
          style={sty.mapBtn}
          onPress={() => navigation.navigate("Map")}
        >
          <Text style={sty.mapBtnText}>{"Map"}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={sty.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#2E7D32"
          />
        }
      >
        <View style={sty.impactCard}>
          <Text style={sty.impactLabel}>{"YOUR IMPACT"}</Text>
          <View style={sty.impactRow}>
            <View style={sty.impactItem}>
              <Text style={sty.impactNum}>{totalCO2.toFixed(1) + "kg"}</Text>
              <Text style={sty.impactSub}>{"CO2 Saved"}</Text>
            </View>
            <View style={sty.impactDivider} />
            <View style={sty.impactItem}>
              <Text style={[sty.impactNum, { color: "#F57F17" }]}>
                {String(totalTokens)}
              </Text>
              <Text style={sty.impactSub}>{"Tokens"}</Text>
            </View>
            <View style={sty.impactDivider} />
            <View style={sty.impactItem}>
              <Text style={[sty.impactNum, { color: "#1565C0" }]}>
                {String(champCount) + "/7"}
              </Text>
              <Text style={sty.impactSub}>{"Emirates"}</Text>
            </View>
          </View>
          {totalCO2 > 0 ? (
            <Text style={sty.impactEquiv}>
              {"= " +
                Math.round(totalCO2 * 4.5) +
                " trees for a day  |  " +
                Math.round(totalCO2 / 0.21) +
                "km of driving avoided"}
            </Text>
          ) : (
            <Text style={sty.impactEquiv}>
              {"Complete challenges to start saving CO2"}
            </Text>
          )}
        </View>

        <Text style={sty.sectionTitle}>{"EMIRATE QUESTS"}</Text>

        {QUESTS.map((quest) => {
          const items = grouped[quest.theme] || [];
          const done = items.filter((c) => completedIds.includes(c.id)).length;
          const total = items.length;
          const isChampion = total > 0 && done === total;
          const isExpanded = expandedTheme === quest.theme;
          const anim = getAnim(quest.theme);

          const maxHeight = anim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, total * rs(72) + rs(16)],
          });

          return (
            <View key={quest.theme} style={sty.questWrap}>
              <TouchableOpacity
                style={[
                  sty.questCard,
                  isChampion
                    ? { borderColor: quest.color, borderWidth: 2 }
                    : null,
                ]}
                onPress={() => toggleExpand(quest.theme)}
                activeOpacity={0.85}
              >
                <View
                  style={[sty.questStripe, { backgroundColor: quest.color }]}
                />
                <View style={sty.questBody}>
                  <View style={sty.questTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={sty.questEmirate}>{quest.emirate}</Text>
                      <Text style={sty.questTagline}>{quest.tagline}</Text>
                    </View>
                    <View style={sty.questRight}>
                      {isChampion ? (
                        <View
                          style={[
                            sty.champBadge,
                            { backgroundColor: quest.color },
                          ]}
                        >
                          <Text style={sty.champText}>{"CHAMPION"}</Text>
                        </View>
                      ) : (
                        <ProgressRing
                          done={done}
                          total={total}
                          color={quest.color}
                        />
                      )}
                    </View>
                  </View>
                  {/* Progress bar */}
                  <View style={sty.progressBarBg}>
                    <View
                      style={[
                        sty.progressBarFill,
                        {
                          backgroundColor: quest.color,
                          width: total > 0 ? (done / total) * 100 + "%" : "0%",
                        },
                      ]}
                    />
                  </View>
                  <View style={sty.questFooter}>
                    <Text style={sty.questTokens}>
                      {items.reduce((s, c) => s + c.tokens, 0) +
                        " tokens available"}
                    </Text>
                    <Text style={[sty.questExpandHint, { color: quest.color }]}>
                      {isExpanded ? "Hide" : "View Challenges"}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>

              {/* Expanded challenge list */}
              <Animated.View
                style={[sty.questExpanded, { maxHeight, opacity: anim }]}
              >
                {items.map((item) => (
                  <ChallengeRow
                    key={item.id}
                    item={item}
                    status={getStatus(item.id)}
                    onPress={() => {
                      setSelectedChallenge(item);
                      setModalVisible(true);
                    }}
                  />
                ))}
              </Animated.View>
            </View>
          );
        })}

        {homeChallenges.length > 0 ? (
          <>
            <Text style={sty.sectionTitle}>{"HOME CHALLENGES"}</Text>
            <Text style={sty.sectionSub}>
              {"Complete from anywhere, just take a photo"}
            </Text>
            {homeChallenges.map((item) => (
              <View key={item.id} style={sty.homeCard}>
                <ChallengeRow
                  item={item}
                  status={getStatus(item.id)}
                  onPress={() => {
                    setSelectedChallenge(item);
                    setModalVisible(true);
                  }}
                />
              </View>
            ))}
          </>
        ) : null}

        {crossChallenges.length > 0 ? (
          <>
            <Text style={sty.sectionTitle}>{"CROSS-EMIRATE"}</Text>
            <Text style={sty.sectionSub}>
              {"The ultimate challenges spanning all 7 emirates"}
            </Text>
            {crossChallenges.map((item) => (
              <View key={item.id} style={sty.homeCard}>
                <ChallengeRow
                  item={item}
                  status={getStatus(item.id)}
                  onPress={() => {
                    setSelectedChallenge(item);
                    setModalVisible(true);
                  }}
                />
              </View>
            ))}
          </>
        ) : null}

        <View style={{ height: rs(40) }} />
      </ScrollView>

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
        onClose={() => setModalVisible(false)}
        onJoin={joinChallenge}
        onMarkComplete={handleMarkComplete}
      />
    </SafeAreaView>
  );
}

const sty = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F5F5" },
  scroll: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: rs(12),
  },
  loadingText: { fontSize: rs(14), color: "#666" },

  // header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#1B5E20",
    paddingHorizontal: rs(20),
    paddingTop: rs(14),
    paddingBottom: rs(18),
  },
  headerTitle: {
    fontSize: rs(22),
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  headerSub: {
    fontSize: rs(12),
    color: "rgba(255,255,255,0.7)",
    marginTop: rs(2),
  },
  mapBtn: {
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: rs(10),
    paddingHorizontal: rs(16),
    paddingVertical: rs(10),
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  mapBtnText: {
    fontSize: rs(13),
    color: "#FFFFFF",
    fontWeight: "700",
  },

  // impact card
  impactCard: {
    margin: rs(16),
    backgroundColor: "#FFFFFF",
    borderRadius: rs(18),
    padding: rs(18),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  impactLabel: {
    fontSize: rs(10),
    fontWeight: "800",
    color: "#999",
    letterSpacing: 1.5,
    marginBottom: rs(12),
  },
  impactRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: rs(12),
  },
  impactItem: { flex: 1, alignItems: "center" },
  impactNum: {
    fontSize: rs(22),
    fontWeight: "800",
    color: "#2E7D32",
  },
  impactSub: {
    fontSize: rs(10),
    color: "#999",
    marginTop: rs(2),
    fontWeight: "600",
  },
  impactDivider: {
    width: 1,
    height: rs(32),
    backgroundColor: "#E0E0E0",
  },
  impactEquiv: {
    fontSize: rs(11),
    color: "#666",
    textAlign: "center",
    fontStyle: "italic",
    paddingTop: rs(8),
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },

  // section titles
  sectionTitle: {
    fontSize: rs(11),
    fontWeight: "800",
    color: "#999",
    letterSpacing: 1.5,
    marginLeft: rs(20),
    marginTop: rs(8),
    marginBottom: rs(6),
  },
  sectionSub: {
    fontSize: rs(12),
    color: "#888",
    marginLeft: rs(20),
    marginBottom: rs(10),
  },

  // quest card
  questWrap: {
    marginHorizontal: rs(16),
    marginBottom: rs(10),
  },
  questCard: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: rs(16),
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  questStripe: {
    width: rs(5),
  },
  questBody: {
    flex: 1,
    padding: rs(14),
  },
  questTop: {
    flexDirection: "row",
    marginBottom: rs(10),
  },
  questEmirate: {
    fontSize: rs(16),
    fontWeight: "800",
    color: "#1B1B1B",
    marginBottom: rs(2),
  },
  questTagline: {
    fontSize: rs(11),
    color: "#999",
    fontStyle: "italic",
  },
  questRight: {
    justifyContent: "center",
    alignItems: "center",
    marginLeft: rs(8),
  },
  champBadge: {
    borderRadius: rs(8),
    paddingHorizontal: rs(10),
    paddingVertical: rs(6),
  },
  champText: {
    fontSize: rs(9),
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 1,
  },

  // progress bar
  progressBarBg: {
    height: rs(4),
    backgroundColor: "#F0F0F0",
    borderRadius: rs(2),
    marginBottom: rs(8),
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: rs(2),
  },

  questFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  questTokens: {
    fontSize: rs(11),
    color: "#999",
    fontWeight: "500",
  },
  questExpandHint: {
    fontSize: rs(12),
    fontWeight: "700",
  },

  /* Expanded list */
  questExpanded: {
    overflow: "hidden",
    paddingTop: rs(4),
  },

  /* Progress ring */
  ring: {
    borderWidth: 3,
    justifyContent: "center",
    alignItems: "center",
  },
  ringText: {
    fontSize: rs(12),
    fontWeight: "800",
  },

  /* Challenge row */
  chalRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: rs(12),
    padding: rs(12),
    marginBottom: rs(6),
    marginHorizontal: rs(2),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  chalRowDone: {
    opacity: 0.55,
  },
  chalRowActive: {
    borderWidth: 1.5,
    borderColor: "#FF9800",
  },
  chalLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: rs(10),
  },
  chalDot: {
    width: rs(10),
    height: rs(10),
    borderRadius: rs(5),
  },
  chalCheck: {
    width: rs(22),
    height: rs(22),
    borderRadius: rs(11),
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#4CAF50",
  },
  chalCheckText: {
    fontSize: rs(11),
    fontWeight: "800",
    color: "#2E7D32",
  },
  chalInfo: { flex: 1 },
  chalTitle: {
    fontSize: rs(13),
    fontWeight: "700",
    color: "#333",
    marginBottom: rs(2),
  },
  chalTitleDone: {
    textDecorationLine: "line-through",
    color: "#999",
  },
  chalMeta: {
    fontSize: rs(10),
    color: "#999",
    fontWeight: "500",
  },
  activeBadge: {
    backgroundColor: "#FFF3E0",
    borderRadius: rs(6),
    paddingHorizontal: rs(8),
    paddingVertical: rs(2),
    marginRight: rs(6),
  },
  activeBadgeText: {
    fontSize: rs(9),
    fontWeight: "700",
    color: "#E65100",
  },
  chalArrow: {
    fontSize: rs(16),
    color: "#CCC",
    fontWeight: "300",
  },

  /* Home / Cross cards */
  homeCard: {
    marginHorizontal: rs(16),
    marginBottom: rs(2),
  },
});
