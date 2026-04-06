// TokensWalletScreen.js
// shows the users eco token balance with tier progression (bronze/silver/gold/platinum)
// displays transaction history with earned/spent filter tabs
// each transaction row has a fade in animation for a nice feel
// tokens are earned by logging habits and completing challenges

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Animated,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { scale as rs } from "../utils/responsive";
import { API_BASE_URL } from "../config/api";

// gamification tier system based on total tokens earned
const TIERS = [
  { name: "Bronze", min: 0, next: 500, color: "#CD7F32", icon: "🥉" },
  { name: "Silver", min: 500, next: 1500, color: "#C0C0C0", icon: "🥈" },
  { name: "Gold", min: 1500, next: 3500, color: "#FFD700", icon: "🥇" },
  { name: "Platinum", min: 3500, next: null, color: "#00BFA5", icon: "🏆" },
];

function getTier(bal) {
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (bal >= TIERS[i].min) return TIERS[i];
  }
  return TIERS[0];
}

// filter tabs for transaction history
function FilterTabs({ active, onChange }) {
  const tabs = [
    { key: "all", label: "All" },
    { key: "earned", label: "Earned" },
    { key: "spent", label: "Spent" },
  ];

  return (
    <View style={styles.filterRow}>
      {tabs.map((t) => {
        const isActive = active === t.key;
        return (
          <TouchableOpacity
            key={t.key}
            style={[styles.filterTab, isActive && styles.filterTabActive]}
            onPress={() => onChange(t.key)}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.filterTabText,
                isActive && styles.filterTabTextActive,
              ]}
            >
              {t.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// single transaction row with fade-in animation
function TransactionRow({ tx, index }) {
  const isEarned = tx.type === "earned";
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 250,
      delay: Math.min(index * 50, 600),
      useNativeDriver: true,
    }).start();
  }, []);

  const sourceIcon =
    {
      challenge: "🏆",
      habit: "🌿",
      redemption: "🛒",
      bonus: "⭐",
    }[tx.source] || "🍃";

  const date = new Date(tx.created_at);
  const dateStr = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timeStr = date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <Animated.View style={[styles.txRow, { opacity: fadeAnim }]}>
      <View
        style={[
          styles.txIconBox,
          { backgroundColor: isEarned ? "#E8F5E9" : "#FFEBEE" },
        ]}
      >
        <Text style={{ fontSize: rs(20) }}>{sourceIcon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.txDesc} numberOfLines={2}>
          {tx.description}
        </Text>
        <Text style={styles.txDate}>
          {dateStr} · {timeStr}
        </Text>
      </View>
      <Text
        style={[styles.txAmount, { color: isEarned ? "#075f0b" : "#C62828" }]}
      >
        {isEarned ? "+" : "−"}
        {tx.amount}
      </Text>
    </Animated.View>
  );
}

// earn card for horizontal scroll section
function EarnCard({ icon, label, tokens, onPress }) {
  return (
    <TouchableOpacity
      style={styles.earnCard}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={styles.earnIcon}>{icon}</Text>
      <Text style={styles.earnLabel}>{label}</Text>
      <Text style={styles.earnTokens}>+{tokens} 🍃</Text>
    </TouchableOpacity>
  );
}

// collapsible info section explaining the token system
function HowItWorks() {
  const [expanded, setExpanded] = useState(false);
  const animHeight = useRef(new Animated.Value(0)).current;

  const toggle = () => {
    Animated.timing(animHeight, {
      toValue: expanded ? 0 : 1,
      duration: 250,
      useNativeDriver: false,
    }).start();
    setExpanded(!expanded);
  };

  const maxHeight = animHeight.interpolate({
    inputRange: [0, 1],
    outputRange: [0, rs(310)],
  });

  const rules = [
    { icon: "🏆", label: "Complete a challenge", value: "50 – 200 tokens" },
    { icon: "🌿", label: "Log a green habit", value: "8 – 15 tokens" },
    {
      icon: "🛒",
      label: "Redeem in Marketplace",
      value: "Spend on eco-rewards",
    },
    { icon: "🥉", label: "Bronze Tier", value: "0 – 499 tokens" },
    { icon: "🥈", label: "Silver Tier", value: "500 – 1,499 tokens" },
    { icon: "🥇", label: "Gold Tier", value: "1,500 – 3,499 tokens" },
    { icon: "🏆", label: "Platinum Tier", value: "3,500+ tokens" },
  ];

  return (
    <View style={styles.howCard}>
      <TouchableOpacity
        style={styles.howHeader}
        onPress={toggle}
        activeOpacity={0.7}
      >
        <Text style={styles.howTitle}>How It Works</Text>
        <Text style={styles.howChevron}>{expanded ? "▲" : "▼"}</Text>
      </TouchableOpacity>
      <Animated.View style={{ maxHeight, overflow: "hidden" }}>
        <View style={styles.howBody}>
          {rules.map((r, i) => (
            <View key={i} style={styles.howRule}>
              <Text style={styles.howRuleIcon}>{r.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.howRuleLabel}>{r.label}</Text>
                <Text style={styles.howRuleValue}>{r.value}</Text>
              </View>
            </View>
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

// shown when user has no transactions yet
function EmptyState({ navigation }) {
  return (
    <View style={styles.emptyBox}>
      <Text style={styles.emptyIcon}>🌱</Text>
      <Text style={styles.emptyTitle}>No transactions yet</Text>
      <Text style={styles.emptyText}>
        Start earning tokens by logging eco-friendly habits or completing
        challenges!
      </Text>
      <View style={styles.emptyActions}>
        <TouchableOpacity
          style={styles.emptyBtn}
          onPress={() => navigation.navigate("CustomHabit")}
          activeOpacity={0.7}
        >
          <Text style={styles.emptyBtnLabel}>🌿 Log a Habit</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.emptyBtn, styles.emptyBtnOutline]}
          onPress={() =>
            navigation.navigate("Main", { screen: "ChallengesList" })
          }
          activeOpacity={0.7}
        >
          <Text style={[styles.emptyBtnLabel, { color: "#1B5E20" }]}>
            🏆 Join a Challenge
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// main wallet screen
export default function TokensWalletScreen({ navigation }) {
  const [balance, setBalance] = useState(0);
  const [totalEarned, setTotalEarned] = useState(0);
  const [totalSpent, setTotalSpent] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(pulseAnim, {
        toValue: 1.05,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start();
  }, [balance]);

  const load = useCallback(async () => {
    setError("");
    try {
      const token = await AsyncStorage.getItem("authToken");
      const userData = await AsyncStorage.getItem("user");
      const user = userData ? JSON.parse(userData) : null;
      const userId = user?.id || user?.user_id || user?.userId;

      if (!token) {
        setError("No auth token found. Please log in again.");
        return;
      }
      if (!userId) {
        setError(`No user ID found.\nUser data: ${JSON.stringify(user)}`);
        return;
      }

      const headers = { Authorization: `Bearer ${token}` };
      const [balRes, txRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/wallet/balance/${userId}`, { headers }),
        axios.get(`${API_BASE_URL}/wallet/transactions/${userId}`, { headers }),
      ]);

      if (balRes.data.success) {
        setBalance(balRes.data.balance);
        setTotalEarned(balRes.data.total_earned);
        setTotalSpent(balRes.data.total_spent);
      }
      if (txRes.data.success) setTransactions(txRes.data.transactions);
    } catch (e) {
      const msg = e.response
        ? `Server error ${e.response.status}: ${JSON.stringify(e.response.data)}`
        : `Network error: ${e.message}`;
      console.error("Wallet load error:", msg);
      setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredTx =
    filter === "all"
      ? transactions
      : transactions.filter((tx) => tx.type === filter);

  const tier = getTier(balance);
  const tokensToNext = tier.next ? tier.next - balance : 0;
  const nextTier = tier.next ? TIERS[TIERS.indexOf(tier) + 1] : null;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={{ marginTop: rs(12), color: "#555" }}>
          Loading wallet…
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={{ fontSize: rs(40), marginBottom: rs(10) }}>⚠️</Text>
        <Text style={styles.errorTitle}>Could not load wallet</Text>
        <Text style={styles.errorMsg}>{error}</Text>
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={() => {
            setLoading(true);
            load();
          }}
        >
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scroll}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor="#2E7D32"
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
        />
      }
    >
      {/* balance card */}
      <View style={styles.balanceCard}>
        <Text style={styles.purposeLine}>
          Earn tokens through sustainable actions. Redeem for real rewards.
        </Text>

        {/* Balance Circle */}
        <Animated.View
          style={[styles.balanceCircle, { transform: [{ scale: pulseAnim }] }]}
        >
          <Text style={styles.balanceNumber}>{balance}</Text>
          <Text style={styles.balanceSub}>Eco Tokens</Text>
        </Animated.View>

        {/* Tier Badge */}
        <View style={[styles.tierBadge, { borderColor: tier.color + "55" }]}>
          <Text style={styles.tierIcon}>{tier.icon}</Text>
          <Text style={[styles.tierName, { color: tier.color }]}>
            {tier.name} Tier
          </Text>
          {nextTier && (
            <Text style={styles.tierNext}>
              · {tokensToNext} to {nextTier.name}
            </Text>
          )}
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>+{totalEarned}</Text>
            <Text style={styles.statLbl}>Earned</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={[styles.statNum, { color: "#EF9A9A" }]}>
              −{totalSpent}
            </Text>
            <Text style={styles.statLbl}>Spent</Text>
          </View>
        </View>

        {/* Redeem */}
        <TouchableOpacity
          style={styles.redeemBtn}
          onPress={() => navigation.navigate("Marketplace")}
          activeOpacity={0.8}
        >
          <Text style={styles.redeemBtnText}>🛒 Redeem Tokens</Text>
        </TouchableOpacity>
      </View>

      {/* earn more section */}
      <Text style={styles.sectionTitle}>Earn More Tokens</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.earnRowContent}
        style={styles.earnRow}
      >
        <EarnCard
          icon="🏆"
          label="Complete Challenge"
          tokens="50–200"
          onPress={() =>
            navigation.navigate("Main", { screen: "ChallengesList" })
          }
        />
        <EarnCard
          icon="🚇"
          label="Take Metro/Bus"
          tokens="10"
          onPress={() => navigation.navigate("CustomHabit")}
        />
        <EarnCard
          icon="🚴"
          label="Cycle to Work"
          tokens="15"
          onPress={() => navigation.navigate("CustomHabit")}
        />
        <EarnCard
          icon="🥗"
          label="Eat Vegetarian"
          tokens="8"
          onPress={() => navigation.navigate("CustomHabit")}
        />
        <EarnCard
          icon="♻️"
          label="Recycle Waste"
          tokens="12"
          onPress={() => navigation.navigate("CustomHabit")}
        />
      </ScrollView>

      {/* transaction history */}
      <Text style={styles.sectionTitle}>Transaction History</Text>
      <FilterTabs active={filter} onChange={setFilter} />

      {filteredTx.length === 0 ? (
        <EmptyState navigation={navigation} />
      ) : (
        <View style={styles.txList}>
          {filteredTx.map((tx, i) => (
            <TransactionRow key={tx.id} tx={tx} index={i} />
          ))}
        </View>
      )}

      {/* how it works */}
      <View style={{ marginTop: rs(20) }}>
        <HowItWorks />
      </View>

      <View style={{ height: rs(30) }} />
    </ScrollView>
  );
}

// styles
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F9F4" },
  scroll: { padding: rs(16) },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },

  // balance card
  balanceCard: {
    backgroundColor: "#1B5E20",
    borderRadius: rs(20),
    padding: rs(20),
    alignItems: "center",
    marginBottom: rs(20),
    elevation: 6,
    shadowColor: "#1B5E20",
    shadowOpacity: 0.35,
    shadowRadius: rs(12),
    shadowOffset: { width: 0, height: rs(4) },
  },
  purposeLine: {
    fontSize: rs(12),
    color: "rgba(255,255,255,0.6)",
    textAlign: "center",
    marginBottom: rs(14),
    lineHeight: rs(17),
    paddingHorizontal: rs(10),
  },
  balanceCircle: {
    width: rs(140),
    height: rs(140),
    borderRadius: rs(70),
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: rs(3),
    borderColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  balanceNumber: {
    fontSize: rs(40),
    fontWeight: "900",
    color: "#fff",
  },
  balanceSub: {
    fontSize: rs(11),
    color: "rgba(255,255,255,0.55)",
    marginTop: rs(-2),
    fontWeight: "600",
    letterSpacing: 0.5,
  },

  // tier badge
  tierBadge: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: rs(12),
    marginBottom: rs(14),
    borderWidth: 1,
    borderRadius: rs(20),
    paddingVertical: rs(5),
    paddingHorizontal: rs(12),
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  tierIcon: { fontSize: rs(14), marginRight: rs(5) },
  tierName: { fontSize: rs(12), fontWeight: "800" },
  tierNext: {
    fontSize: rs(11),
    color: "rgba(255,255,255,0.5)",
    marginLeft: rs(4),
    fontWeight: "500",
  },
  tierRange: {
    fontSize: rs(10),
    color: "rgba(255,255,255,0.4)",
    textAlign: "center",
    marginBottom: rs(14),
    letterSpacing: 0.3,
  },

  // stats row
  statsRow: {
    flexDirection: "row",
    width: "100%",
    marginBottom: rs(14),
  },
  statBox: { flex: 1, alignItems: "center" },
  statNum: { fontSize: rs(18), fontWeight: "800", color: "#fff" },
  statLbl: {
    fontSize: rs(10),
    color: "rgba(255,255,255,0.5)",
    marginTop: rs(2),
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
    marginHorizontal: rs(6),
  },

  // redeem button
  redeemBtn: {
    backgroundColor: "#fff",
    borderRadius: rs(12),
    paddingVertical: rs(13),
    width: "100%",
    alignItems: "center",
  },
  redeemBtnText: {
    fontSize: rs(15),
    fontWeight: "800",
    color: "#1B5E20",
  },

  // section title
  sectionTitle: {
    fontSize: rs(15),
    fontWeight: "700",
    color: "#1B5E20",
    marginBottom: rs(10),
  },

  // filter tabs
  filterRow: {
    flexDirection: "row",
    marginBottom: rs(12),
    backgroundColor: "#E8F5E9",
    borderRadius: rs(10),
    padding: rs(3),
  },
  filterTab: {
    flex: 1,
    paddingVertical: rs(9),
    alignItems: "center",
    borderRadius: rs(8),
  },
  filterTabActive: {
    backgroundColor: "#fff",
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: rs(3),
  },
  filterTabText: {
    fontSize: rs(13),
    fontWeight: "600",
    color: "#81C784",
  },
  filterTabTextActive: {
    color: "#1B5E20",
    fontWeight: "700",
  },

  // earn more cards
  earnRow: { marginBottom: rs(20) },
  earnRowContent: { paddingHorizontal: rs(2) },
  earnCard: {
    backgroundColor: "#fff",
    borderRadius: rs(14),
    paddingVertical: rs(14),
    paddingHorizontal: rs(12),
    alignItems: "center",
    marginRight: rs(10),
    width: rs(105),
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: rs(4),
  },
  earnIcon: { fontSize: rs(28), marginBottom: rs(6) },
  earnLabel: {
    fontSize: rs(11),
    color: "#555",
    textAlign: "center",
    marginBottom: rs(6),
    fontWeight: "600",
    lineHeight: rs(15),
  },
  earnTokens: {
    fontSize: rs(12),
    fontWeight: "800",
    color: "#2E7D32",
  },

  // transactions list
  txList: {
    backgroundColor: "#fff",
    borderRadius: rs(14),
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: rs(4),
  },
  txRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: rs(12),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  txIconBox: {
    width: rs(40),
    height: rs(40),
    borderRadius: rs(20),
    justifyContent: "center",
    alignItems: "center",
    marginRight: rs(10),
  },
  txDesc: { fontSize: rs(13), color: "#333", fontWeight: "500" },
  txDate: { fontSize: rs(10), color: "#bbb", marginTop: rs(2) },
  txAmount: { fontSize: rs(16), fontWeight: "800", marginLeft: rs(8) },

  // empty state
  emptyBox: {
    alignItems: "center",
    paddingVertical: rs(28),
    paddingHorizontal: rs(20),
    backgroundColor: "#fff",
    borderRadius: rs(14),
    elevation: 1,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: rs(4),
  },
  emptyIcon: { fontSize: rs(40), marginBottom: rs(10) },
  emptyTitle: {
    fontSize: rs(16),
    fontWeight: "700",
    color: "#333",
    marginBottom: rs(6),
  },
  emptyText: {
    fontSize: rs(12),
    color: "#999",
    textAlign: "center",
    lineHeight: rs(18),
    marginBottom: rs(16),
  },
  emptyActions: {
    flexDirection: "row",
    gap: rs(10),
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1B5E20",
    borderRadius: rs(10),
    paddingVertical: rs(10),
    paddingHorizontal: rs(16),
  },
  emptyBtnOutline: {
    backgroundColor: "#E8F5E9",
  },
  emptyBtnLabel: {
    fontSize: rs(12),
    fontWeight: "700",
    color: "#fff",
  },

  // how it works
  howCard: {
    backgroundColor: "#fff",
    borderRadius: rs(14),
    elevation: 1,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: rs(4),
    overflow: "hidden",
  },
  howHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: rs(14),
    paddingHorizontal: rs(16),
  },
  howTitle: { fontSize: rs(14), fontWeight: "700", color: "#1B5E20" },
  howChevron: { fontSize: rs(11), color: "#999" },
  howBody: { paddingHorizontal: rs(16), paddingBottom: rs(14) },
  howRule: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: rs(10),
  },
  howRuleIcon: { fontSize: rs(20), marginRight: rs(10), width: rs(28) },
  howRuleLabel: { fontSize: rs(13), fontWeight: "600", color: "#333" },
  howRuleValue: { fontSize: rs(11), color: "#777", marginTop: rs(1) },

  // error state
  errorTitle: {
    fontSize: rs(16),
    fontWeight: "700",
    color: "#333",
    marginBottom: rs(8),
  },
  errorMsg: {
    fontSize: rs(12),
    color: "#C62828",
    textAlign: "center",
    marginBottom: rs(20),
    paddingHorizontal: rs(24),
    lineHeight: rs(18),
  },
  retryBtn: {
    backgroundColor: "#2E7D32",
    borderRadius: rs(10),
    paddingVertical: rs(11),
    paddingHorizontal: rs(28),
  },
  retryBtnText: { fontSize: rs(14), fontWeight: "700", color: "#fff" },
});
