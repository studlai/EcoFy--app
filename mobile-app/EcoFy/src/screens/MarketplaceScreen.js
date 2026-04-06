// MarketplaceScreen.js
// token redemption marketplace where users spend eco tokens on partner discounts
// shows available partners as cards with token cost, and redeemed vouchers with coupon codes
// has category filter (food, transport, shopping, etc) and a confirmation modal
// voucher codes can be copied to clipboard

import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
  RefreshControl,
  Clipboard,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import axios from "axios";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";
import { API_BASE_URL } from "../config/api";
const CARD_WIDTH = (width - 48) / 2;

const CATEGORIES = [
  "All",
  "Food",
  "Transport",
  "Shopping",
  "Health",
  "Entertainment",
];

// partner card
function PartnerCard({ partner, balance, onRedeem }) {
  const canAfford = balance >= partner.token_cost;
  return (
    <View style={styles.partnerCard}>
      <Text style={styles.partnerEmoji}>{partner.logo_emoji || "🏪"}</Text>
      <Text style={styles.partnerName} numberOfLines={2}>
        {partner.name}
      </Text>
      <Text style={styles.partnerDiscount} numberOfLines={2}>
        {partner.discount_label}
      </Text>
      <View style={styles.partnerCostRow}>
        <Text style={styles.partnerCost}>{partner.token_cost}</Text>
        <Text style={styles.partnerCostLabel}> tokens</Text>
      </View>
      <TouchableOpacity
        style={[
          styles.redeemCardBtn,
          !canAfford && styles.redeemCardBtnDisabled,
        ]}
        onPress={() => canAfford && onRedeem(partner)}
        disabled={!canAfford}
        activeOpacity={0.8}
      >
        <Text
          style={[
            styles.redeemCardBtnText,
            !canAfford && styles.redeemCardBtnTextDisabled,
          ]}
        >
          {canAfford ? "Redeem" : "Need more tokens"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

// voucher card
function VoucherCard({ voucher }) {
  const expires = new Date(voucher.expires_at);
  const isExpired = expires < new Date();
  const expiresStr = expires.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const copyCode = () => {
    if (Clipboard && Clipboard.setString) {
      Clipboard.setString(voucher.coupon_code);
      Alert.alert("Copied!", "Coupon code copied to clipboard.");
    }
  };

  return (
    <View style={[styles.voucherCard, isExpired && styles.voucherCardExpired]}>
      <View style={styles.voucherTop}>
        <Text style={styles.voucherEmoji}>{voucher.logo_emoji || "🎟️"}</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.voucherPartner}>{voucher.partner_name}</Text>
          <Text style={styles.voucherDiscount}>{voucher.discount_label}</Text>
          <Text
            style={[styles.voucherExpiry, isExpired && { color: "#C62828" }]}
          >
            {isExpired ? "⚠️ Expired" : `Valid until ${expiresStr}`}
          </Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.couponBox}
        onPress={copyCode}
        activeOpacity={0.7}
      >
        <Text style={styles.couponCode}>{voucher.coupon_code}</Text>
        <Text style={styles.couponTap}>Tap to copy</Text>
      </TouchableOpacity>
    </View>
  );
}

// token marketplace - redeem eco tokens for partner discount vouchers
export default function MarketplaceScreen({ navigation }) {
  const [tab, setTab] = useState("redeem");
  const [balance, setBalance] = useState(0);
  const [partners, setPartners] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
  const [successModal, setSuccessModal] = useState(null);
  const [redeeming, setRedeeming] = useState(false);
  const [authInfo, setAuthInfo] = useState({ userId: null, token: null });

  const load = useCallback(async () => {
    try {
      const storedToken = await AsyncStorage.getItem("authToken");
      const userData = await AsyncStorage.getItem("user");
      const user = userData ? JSON.parse(userData) : null;
      const uid = user?.id || user?.user_id || user?.userId;
      if (!uid || !storedToken) return;

      setAuthInfo({ userId: uid, token: storedToken });
      const headers = { Authorization: `Bearer ${storedToken}` };

      const [balRes, partnersRes, vouchersRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/wallet/balance/${uid}`, { headers }),
        axios.get(`${API_BASE_URL}/wallet/marketplace`, { headers }),
        axios.get(`${API_BASE_URL}/wallet/my-vouchers/${uid}`, { headers }),
      ]);

      if (balRes.data.success) setBalance(balRes.data.balance);
      if (partnersRes.data.success) setPartners(partnersRes.data.partners);
      if (vouchersRes.data.success) setVouchers(vouchersRes.data.vouchers);
    } catch (e) {
      console.error("Marketplace load error:", e);
      Alert.alert("Error", "Could not load marketplace. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // call backend to deduct tokens and generate a coupon code
  const handleRedeem = async (partner) => {
    setConfirmModal(null);
    setRedeeming(true);
    try {
      const { userId, token } = authInfo;
      const headers = { Authorization: `Bearer ${token}` };
      const res = await axios.post(
        `${API_BASE_URL}/wallet/redeem`,
        { userId, partnerId: partner.id },
        { headers },
      );
      if (res.data.success) {
        setBalance(res.data.new_balance);
        setSuccessModal(res.data);
        // refresh vouchers
        const vRes = await axios.get(
          `${API_BASE_URL}/wallet/my-vouchers/${userId}`,
          { headers },
        );
        if (vRes.data.success) setVouchers(vRes.data.vouchers);
      }
    } catch (e) {
      const msg =
        e.response?.data?.error || "Redemption failed. Please try again.";
      Alert.alert("Redemption Failed", msg);
    } finally {
      setRedeeming(false);
    }
  };

  const filteredPartners =
    category === "All"
      ? partners
      : partners.filter(
          (p) => p.category?.toLowerCase() === category.toLowerCase(),
        );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2E7D32" />
        <Text style={{ marginTop: rs(12), color: "#555" }}>
          Loading Marketplace…
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#F1F8F1" }}>
      {/* header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.7}
        >
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Eco Marketplace</Text>
        <View style={styles.balancePill}>
          <Text style={styles.balancePillText}>{balance}</Text>
          <Text style={styles.balancePillEmoji}> 🪙</Text>
        </View>
      </View>

      {/* tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === "redeem" && styles.tabBtnActive]}
          onPress={() => setTab("redeem")}
          activeOpacity={0.8}
        >
          <Text
            style={[styles.tabText, tab === "redeem" && styles.tabTextActive]}
          >
            🏪 Redeem
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === "vouchers" && styles.tabBtnActive]}
          onPress={() => setTab("vouchers")}
          activeOpacity={0.8}
        >
          <Text
            style={[styles.tabText, tab === "vouchers" && styles.tabTextActive]}
          >
            🎟️ My Vouchers{vouchers.length > 0 ? `  (${vouchers.length})` : ""}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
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
        {tab === "redeem" ? (
          <>
            {/* Category chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 16 }}
              contentContainerStyle={{ paddingRight: 8 }}
            >
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.catChip,
                    category === cat && styles.catChipActive,
                  ]}
                  onPress={() => setCategory(cat)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.catChipText,
                      category === cat && styles.catChipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {filteredPartners.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={{ fontSize: rs(48) }}>🏪</Text>
                <Text style={styles.emptyText}>
                  No partners in this category yet.{"\n"}Check back soon!
                </Text>
              </View>
            ) : (
              <View style={styles.partnersGrid}>
                {filteredPartners.map((p) => (
                  <PartnerCard
                    key={p.id}
                    partner={p}
                    balance={balance}
                    onRedeem={(partner) => setConfirmModal(partner)}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <>
            {vouchers.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={{ fontSize: rs(48) }}>🎟️</Text>
                <Text style={styles.emptyText}>
                  No vouchers yet.{"\n"}Redeem your tokens to get discount
                  coupons!
                </Text>
                <TouchableOpacity
                  style={styles.goRedeemBtn}
                  onPress={() => setTab("redeem")}
                  activeOpacity={0.8}
                >
                  <Text style={styles.goRedeemBtnText}>Browse Deals →</Text>
                </TouchableOpacity>
              </View>
            ) : (
              vouchers.map((v) => <VoucherCard key={v.id} voucher={v} />)
            )}
          </>
        )}
      </ScrollView>

      {/* confirm redeem modal */}
      <Modal
        visible={!!confirmModal}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            {confirmModal && (
              <>
                <Text style={styles.modalEmoji}>
                  {confirmModal.logo_emoji || "🏪"}
                </Text>
                <Text style={styles.modalTitle}>{confirmModal.name}</Text>
                <Text style={styles.modalDiscount}>
                  {confirmModal.discount_label}
                </Text>
                <View style={styles.modalRow}>
                  <Text style={styles.modalRowLabel}>Cost</Text>
                  <Text style={[styles.modalRowValue, { color: "#C62828" }]}>
                    {confirmModal.token_cost} 🪙
                  </Text>
                </View>
                <View style={styles.modalRow}>
                  <Text style={styles.modalRowLabel}>Balance after</Text>
                  <Text style={[styles.modalRowValue, { color: "#2E7D32" }]}>
                    {balance - confirmModal.token_cost} 🪙
                  </Text>
                </View>
                <Text style={styles.modalNote}>
                  You will receive a coupon code valid for 30 days.
                </Text>
                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    style={styles.modalCancelBtn}
                    onPress={() => setConfirmModal(null)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.modalConfirmBtn}
                    onPress={() => handleRedeem(confirmModal)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.modalConfirmText}>Confirm</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* success modal */}
      <Modal
        visible={!!successModal}
        transparent
        animationType="slide"
        onRequestClose={() => setSuccessModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            {successModal && (
              <>
                <Text style={{ fontSize: rs(52), marginBottom: rs(8) }}>🎉</Text>
                <Text style={styles.successTitle}>Redeemed!</Text>
                <Text style={styles.successSub}>
                  {successModal.discount} at {successModal.partner}
                </Text>
                <View style={styles.couponBig}>
                  <Text style={styles.couponBigCode}>
                    {successModal.coupon_code}
                  </Text>
                  <Text style={styles.couponBigLabel}>Your Coupon Code</Text>
                </View>
                <Text style={styles.couponExpiry}>
                  Valid until{" "}
                  {new Date(successModal.expires_at).toLocaleDateString(
                    "en-GB",
                    {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    },
                  )}
                </Text>
                <Text style={styles.newBalanceText}>
                  New balance: {successModal.new_balance} 🪙
                </Text>
                <TouchableOpacity
                  style={[styles.modalConfirmBtn, { width: "100%" }]}
                  onPress={() => {
                    setSuccessModal(null);
                    setTab("vouchers");
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={styles.modalConfirmText}>View My Vouchers</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* redeeming overlay */}
      {redeeming && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={{ color: "#fff", marginTop: rs(12), fontWeight: "600" }}>
            Redeeming…
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },

  // Header
  header: {
    backgroundColor: "#1B5E20",
    flexDirection: "row",
    alignItems: "center",
    paddingTop: rs(52),
    paddingBottom: rs(16),
    paddingHorizontal: rs(16),
    gap: rs(10),
  },
  backBtn: { padding: rs(4) },
  backArrow: { fontSize: rs(26), color: "#fff", fontWeight: "300" },
  headerTitle: { flex: 1, fontSize: rs(20), fontWeight: "800", color: "#fff" },
  balancePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: rs(20),
    paddingVertical: rs(6),
    paddingHorizontal: rs(14),
  },
  balancePillText: { fontSize: rs(15), fontWeight: "800", color: "#fff" },
  balancePillEmoji: { fontSize: rs(14), lineHeight: rs(20) },

  // Tabs
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E8E8E8",
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: rs(14),
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  tabBtnActive: { borderBottomColor: "#2E7D32" },
  tabText: { fontSize: rs(14), fontWeight: "600", color: "#999" },
  tabTextActive: { color: "#2E7D32" },

  // Category chips
  catChip: {
    backgroundColor: "#fff",
    borderRadius: rs(20),
    paddingVertical: rs(8),
    paddingHorizontal: rs(16),
    marginRight: rs(8),
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
  },
  catChipActive: { backgroundColor: "#2E7D32", borderColor: "#2E7D32" },
  catChipText: { fontSize: rs(13), color: "#666", fontWeight: "600" },
  catChipTextActive: { color: "#fff" },

  // Partner cards grid
  partnersGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: rs(12),
  },
  partnerCard: {
    width: CARD_WIDTH,
    backgroundColor: "#fff",
    borderRadius: rs(16),
    padding: rs(16),
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: rs(6),
    shadowOffset: { width: 0, height: 2 },
  },
  partnerEmoji: { fontSize: rs(40), lineHeight: rs(50), marginBottom: rs(8) },
  partnerName: {
    fontSize: rs(14),
    fontWeight: "700",
    color: "#1B5E20",
    textAlign: "center",
    marginBottom: rs(4),
  },
  partnerDiscount: {
    fontSize: rs(12),
    color: "#666",
    textAlign: "center",
    marginBottom: rs(10),
    lineHeight: rs(17),
  },
  partnerCostRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginBottom: rs(14),
  },
  partnerCost: { fontSize: rs(22), fontWeight: "900", color: "#2E7D32" },
  partnerCostLabel: { fontSize: rs(12), color: "#888" },
  redeemCardBtn: {
    backgroundColor: "#2E7D32",
    borderRadius: rs(10),
    paddingVertical: rs(10),
    width: "100%",
    alignItems: "center",
  },
  redeemCardBtnDisabled: { backgroundColor: "#EBEBEB" },
  redeemCardBtnText: { fontSize: rs(13), fontWeight: "700", color: "#fff" },
  redeemCardBtnTextDisabled: { color: "#AAA" },

  // Voucher cards
  voucherCard: {
    backgroundColor: "#fff",
    borderRadius: rs(16),
    padding: rs(16),
    marginBottom: rs(12),
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: rs(4),
  },
  voucherCardExpired: { opacity: 0.55 },
  voucherTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: rs(12),
    gap: rs(12),
  },
  voucherEmoji: { fontSize: rs(36), lineHeight: rs(44) },
  voucherPartner: { fontSize: rs(15), fontWeight: "700", color: "#1B5E20" },
  voucherDiscount: { fontSize: rs(13), color: "#555", marginTop: 2 },
  voucherExpiry: { fontSize: rs(11), color: "#888", marginTop: rs(5) },
  couponBox: {
    backgroundColor: "#F1F8F1",
    borderRadius: rs(10),
    paddingVertical: rs(14),
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#A5D6A7",
    borderStyle: "dashed",
  },
  couponCode: {
    fontSize: rs(18),
    fontWeight: "900",
    color: "#1B5E20",
    letterSpacing: 2,
  },
  couponTap: { fontSize: rs(11), color: "#888", marginTop: rs(3) },

  // Empty state
  emptyBox: { alignItems: "center", paddingVertical: rs(60) },
  emptyText: {
    fontSize: rs(14),
    color: "#888",
    textAlign: "center",
    marginTop: rs(14),
    lineHeight: rs(22),
  },
  goRedeemBtn: {
    marginTop: rs(22),
    backgroundColor: "#2E7D32",
    borderRadius: rs(12),
    paddingVertical: rs(13),
    paddingHorizontal: rs(28),
  },
  goRedeemBtnText: { fontSize: rs(14), fontWeight: "700", color: "#fff" },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.52)",
    justifyContent: "center",
    alignItems: "center",
    padding: rs(24),
  },
  modalBox: {
    backgroundColor: "#fff",
    borderRadius: rs(22),
    padding: rs(24),
    width: "100%",
    alignItems: "center",
  },
  modalEmoji: { fontSize: rs(52), lineHeight: rs(64), marginBottom: rs(8) },
  modalTitle: {
    fontSize: rs(20),
    fontWeight: "800",
    color: "#1B5E20",
    marginBottom: rs(4),
    textAlign: "center",
  },
  modalDiscount: {
    fontSize: rs(14),
    color: "#666",
    marginBottom: rs(18),
    textAlign: "center",
  },
  modalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    backgroundColor: "#F7F7F7",
    borderRadius: rs(10),
    paddingVertical: rs(10),
    paddingHorizontal: rs(14),
    marginBottom: rs(8),
  },
  modalRowLabel: { fontSize: rs(14), color: "#666" },
  modalRowValue: { fontSize: rs(16), fontWeight: "800" },
  modalNote: {
    fontSize: rs(12),
    color: "#999",
    textAlign: "center",
    marginVertical: rs(16),
    lineHeight: rs(18),
  },
  modalButtons: { flexDirection: "row", gap: rs(12), width: "100%" },
  modalCancelBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: "#DDD",
    borderRadius: rs(12),
    paddingVertical: rs(14),
    alignItems: "center",
  },
  modalCancelText: { fontSize: rs(15), fontWeight: "600", color: "#777" },
  modalConfirmBtn: {
    flex: 1,
    backgroundColor: "#2E7D32",
    borderRadius: rs(12),
    paddingVertical: rs(14),
    alignItems: "center",
  },
  modalConfirmText: { fontSize: rs(15), fontWeight: "700", color: "#fff" },

  // Success modal
  successTitle: {
    fontSize: rs(26),
    fontWeight: "900",
    color: "#1B5E20",
    marginBottom: rs(6),
  },
  successSub: {
    fontSize: rs(14),
    color: "#666",
    marginBottom: rs(22),
    textAlign: "center",
    lineHeight: rs(20),
  },
  couponBig: {
    backgroundColor: "#F1F8F1",
    borderRadius: rs(14),
    paddingVertical: rs(20),
    paddingHorizontal: rs(30),
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#A5D6A7",
    borderStyle: "dashed",
    width: "100%",
    marginBottom: rs(14),
  },
  couponBigCode: {
    fontSize: rs(26),
    fontWeight: "900",
    color: "#1B5E20",
    letterSpacing: 3,
  },
  couponBigLabel: { fontSize: rs(12), color: "#888", marginTop: rs(4) },
  couponExpiry: { fontSize: rs(12), color: "#888", marginBottom: rs(6) },
  newBalanceText: {
    fontSize: rs(14),
    fontWeight: "700",
    color: "#2E7D32",
    marginBottom: rs(22),
  },

  // Loading overlay
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
  },
});
