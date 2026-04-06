// ExploreScreen.js
// community feed with social features: posts, reactions, comments
// shows habit logs, challenge completions and milestones from all users
// also has a city comparison section that ranks uae cities by carbon savings
// users can create posts, react with emojis, and comment on others posts

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  FlatList,
  Animated,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import storage from "../utils/storage";
import api from "../services/api";
import { scale as rs, SCREEN_WIDTH as width } from "../utils/responsive";

// time ago helper for post timestamps
const timeAgo = (date) => {
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
};

const POST_TYPE_CONFIG = {
  habit: {
    icon: "\u{1F331}",
    label: "Eco Habit",
    color: "#2E7D32",
    bg: "#E8F5E9",
  },
  challenge: {
    icon: "\u{1F3C6}",
    label: "Challenge",
    color: "#E65100",
    bg: "#FFF3E0",
  },
  milestone: {
    icon: "\u{2B50}",
    label: "Milestone",
    color: "#6A1B9A",
    bg: "#F3E5F5",
  },
  tip: { icon: "\u{1F4A1}", label: "Eco Tip", color: "#1565C0", bg: "#E3F2FD" },
};

const CATEGORY_ICONS = {
  transport: "\u{1F68C}",
  food: "\u{1F957}",
  energy: "\u{26A1}",
  waste: "\u{267B}\u{FE0F}",
};

const CITY_EMOJIS = {
  Dubai: "\u{1F3D9}\u{FE0F}",
  "Abu Dhabi": "\u{1F3DB}\u{FE0F}",
  Sharjah: "\u{1F3F0}",
  Ajman: "\u{1F3D6}\u{FE0F}",
  "Ras Al Khaimah": "\u{26F0}\u{FE0F}",
  Fujairah: "\u{1F30A}",
  "Umm Al Quwain": "\u{1F334}",
};

// post card
function PostCard({ post, onReact, currentUserId }) {
  const config = POST_TYPE_CONFIG[post.type] || POST_TYPE_CONFIG.habit;
  const authorName =
    `${post.author.firstName || ""} ${post.author.lastName || ""}`.trim() ||
    "EcoFy User";
  const initials = authorName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <View style={pc.card}>
      {/* Header */}
      <View style={pc.header}>
        <View style={[pc.avatar, { backgroundColor: config.bg }]}>
          <Text style={[pc.avatarText, { color: config.color }]}>
            {initials}
          </Text>
        </View>
        <View style={pc.headerInfo}>
          <Text style={pc.authorName} numberOfLines={1}>
            {authorName}
          </Text>
          <Text style={pc.meta}>
            {post.city} {"\u00B7"} {timeAgo(post.createdAt)}
          </Text>
        </View>
        <View style={[pc.typeBadge, { backgroundColor: config.bg }]}>
          <Text style={pc.typeBadgeIcon}>{config.icon}</Text>
          <Text style={[pc.typeBadgeText, { color: config.color }]}>
            {config.label}
          </Text>
        </View>
      </View>

      {/* Content */}
      <Text style={pc.content}>{post.content}</Text>

      {/* Impact bar */}
      {(post.carbonSaved > 0 || post.tokensEarned > 0) && (
        <View style={pc.impactRow}>
          {post.carbonSaved > 0 && (
            <View style={pc.impactChip}>
              <Text style={pc.impactIcon}>{"\u{1F33F}"}</Text>
              <Text style={pc.impactVal}>
                {post.carbonSaved.toFixed(1)} kg CO{"\u2082"} saved
              </Text>
            </View>
          )}
          {post.tokensEarned > 0 && (
            <View style={[pc.impactChip, { backgroundColor: "#FFF8E1" }]}>
              <Text style={pc.coinEmoji}>{"🪙"}</Text>
              <Text style={[pc.impactVal, { color: "#E65100" }]}>
                +{post.tokensEarned}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Reaction bar */}
      <View style={pc.actionRow}>
        <TouchableOpacity
          style={[pc.reactBtn, post.userReacted && pc.reactBtnActive]}
          onPress={() => onReact(post.id)}
          activeOpacity={0.7}
        >
          <Text style={pc.reactIcon}>
            {post.userReacted ? "\u{1F33F}" : "\u{1F343}"}
          </Text>
          <Text
            style={[
              pc.reactCount,
              post.userReacted && { color: "#2E7D32", fontWeight: "700" },
            ]}
          >
            {post.reactionsCount || ""}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// city comparison card
function CityCard({ city, rank, userCity }) {
  const isMyCity = city.city === userCity;
  const emoji = CITY_EMOJIS[city.city] || "\u{1F3D9}\u{FE0F}";
  const barWidth =
    city.totalCarbonSaved > 0
      ? Math.min(
          (city.totalCarbonSaved / (city.totalCarbonSaved * 1.5)) * 100,
          100,
        )
      : 0;

  return (
    <View style={[cc.row, isMyCity && cc.rowHighlight]}>
      <Text style={cc.rank}>
        {rank === 1
          ? "\u{1F947}"
          : rank === 2
            ? "\u{1F948}"
            : rank === 3
              ? "\u{1F949}"
              : `#${rank}`}
      </Text>
      <Text style={cc.emoji}>{emoji}</Text>
      <View style={cc.info}>
        <Text style={[cc.cityName, isMyCity && { color: "#2E7D32" }]}>
          {city.city} {isMyCity ? "(You)" : ""}
        </Text>
        <View style={cc.barTrack}>
          <View style={[cc.barFill, { width: `${Math.max(barWidth, 8)}%` }]} />
        </View>
        <Text style={cc.stats}>
          {city.totalCarbonSaved.toFixed(1)} kg saved {"\u00B7"}{" "}
          {city.activeUsers} active
        </Text>
      </View>
      <View style={cc.avgBox}>
        <Text style={cc.avgNum}>{city.avgPerUser.toFixed(1)}</Text>
        <Text style={cc.avgLbl}>kg/user</Text>
      </View>
    </View>
  );
}

// trending activity pill
function TrendingPill({ item, index }) {
  const icon = CATEGORY_ICONS[item.category] || "\u{1F331}";
  const activityName = (item.activity || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <View style={tp.pill}>
      <View style={tp.rankCircle}>
        <Text style={tp.rankText}>{index + 1}</Text>
      </View>
      <Text style={tp.icon}>{icon}</Text>
      <View style={tp.info}>
        <Text style={tp.name} numberOfLines={1}>
          {activityName}
        </Text>
        <Text style={tp.sub}>
          {item.userCount} {item.userCount === 1 ? "person" : "people"}{" "}
          {"\u00B7"} {item.totalSaved.toFixed(1)} kg CO{"\u2082"}
        </Text>
      </View>
    </View>
  );
}

// share modal
function ShareModal({ visible, onClose, onSubmit }) {
  const [content, setContent] = useState("");
  const [postType, setPostType] = useState("tip");
  const [submitting, setSubmitting] = useState(false);

  const types = [
    { key: "tip", label: "\u{1F4A1} Tip", color: "#1565C0" },
    { key: "habit", label: "\u{1F331} Habit", color: "#2E7D32" },
    { key: "milestone", label: "\u{2B50} Win", color: "#6A1B9A" },
  ];

  const handleSubmit = async () => {
    if (!content.trim()) return;
    setSubmitting(true);
    await onSubmit({ postType, content: content.trim() });
    setContent("");
    setPostType("tip");
    setSubmitting(false);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={sm.overlay}
      >
        <View style={sm.sheet}>
          <View style={sm.handle} />
          <Text style={sm.title}>Share with Community</Text>
          <Text style={sm.subtitle}>
            Post an eco tip, habit win, or milestone
          </Text>

          {/* Type selector */}
          <View style={sm.typeRow}>
            {types.map((t) => (
              <TouchableOpacity
                key={t.key}
                style={[
                  sm.typeBtn,
                  postType === t.key && {
                    backgroundColor: t.color + "18",
                    borderColor: t.color,
                  },
                ]}
                onPress={() => setPostType(t.key)}
              >
                <Text
                  style={[
                    sm.typeBtnText,
                    postType === t.key && { color: t.color, fontWeight: "700" },
                  ]}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Input */}
          <TextInput
            style={sm.input}
            placeholder={
              postType === "tip"
                ? "Share an eco tip with others..."
                : postType === "habit"
                  ? "What green habit did you do today?"
                  : "Celebrate an eco milestone..."
            }
            placeholderTextColor="#BDBDBD"
            value={content}
            onChangeText={setContent}
            multiline
            maxLength={280}
            textAlignVertical="top"
          />
          <Text style={sm.charCount}>{content.length}/280</Text>

          {/* Actions */}
          <View style={sm.actions}>
            <TouchableOpacity style={sm.cancelBtn} onPress={onClose}>
              <Text style={sm.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[sm.postBtn, !content.trim() && { opacity: 0.4 }]}
              onPress={handleSubmit}
              disabled={!content.trim() || submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Text style={sm.postText}>Post</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// community feed, city leaderboard, and trending activities
export default function ExploreScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState(0); // 0=Feed, 1=Cities, 2=Trending
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedPosts, setFeedPosts] = useState([]);
  const [cityData, setCityData] = useState([]);
  const [trending, setTrending] = useState({ habits: [], challenges: [] });
  const [userCity, setUserCity] = useState("Dubai");
  const [userId, setUserId] = useState(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [feedFilter, setFeedFilter] = useState("city"); // city | all
  const tabAnim = useRef(new Animated.Value(0)).current;

  const load = useCallback(async () => {
    try {
      const token = await storage.getToken();
      if (!token) return;
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`;

      const storedUser = await storage.getUserData("user");
      const city = storedUser?.city || "Dubai";
      const uid = storedUser?.id || storedUser?.user_id || storedUser?.userId;
      setUserCity(city);
      setUserId(uid);

      // Fetch all data in parallel
      const [feedRes, cityRes, trendRes] = await Promise.allSettled([
        api.get(`/community/feed?city=${encodeURIComponent(city)}&limit=20`),
        api.get("/community/city-comparison"),
        api.get(`/community/trending?city=${encodeURIComponent(city)}`),
      ]);

      if (feedRes.status === "fulfilled" && feedRes.value.data?.success) {
        setFeedPosts(feedRes.value.data.posts || []);
      }
      if (cityRes.status === "fulfilled" && cityRes.value.data?.success) {
        setCityData(cityRes.value.data.cities || []);
      }
      if (trendRes.status === "fulfilled" && trendRes.value.data?.success) {
        setTrending({
          habits: trendRes.value.data.trendingHabits || [],
          challenges: trendRes.value.data.trendingChallenges || [],
        });
      }
    } catch (e) {
      console.error("Explore load error:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const switchTab = (index) => {
    setActiveTab(index);
    Animated.spring(tabAnim, {
      toValue: index,
      useNativeDriver: true,
      tension: 68,
      friction: 12,
    }).start();
  };

  // toggle reaction on a post, optimistically update the count
  const handleReact = async (postId) => {
    try {
      const res = await api.post(`/community/react/${postId}`);
      if (res.data?.success) {
        setFeedPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  userReacted: res.data.reacted,
                  reactionsCount: res.data.reacted
                    ? (p.reactionsCount || 0) + 1
                    : Math.max((p.reactionsCount || 0) - 1, 0),
                }
              : p,
          ),
        );
      }
    } catch (e) {
      console.log("React error:", e.message);
    }
  };

  const handleShare = async ({ postType, content }) => {
    try {
      await api.post("/community/post", { postType, content });
      // Refresh feed
      const feedRes = await api.get(
        `/community/feed?city=${feedFilter === "city" ? encodeURIComponent(userCity) : "all"}&limit=20`,
      );
      if (feedRes.data?.success) setFeedPosts(feedRes.data.posts || []);
    } catch (e) {
      console.log("Share error:", e.message);
    }
  };

  const toggleFeedFilter = async (filter) => {
    setFeedFilter(filter);
    try {
      const feedRes = await api.get(
        `/community/feed?city=${filter === "city" ? encodeURIComponent(userCity) : "all"}&limit=20`,
      );
      if (feedRes.data?.success) setFeedPosts(feedRes.data.posts || []);
    } catch (e) {
      console.log("Feed filter error:", e.message);
    }
  };

  // Tab indicator translation
  const tabWidth = (width - rs(40)) / 3;
  const indicatorTranslate = tabAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, tabWidth, tabWidth * 2],
  });

  if (loading) {
    return (
      <SafeAreaView style={s.container} edges={["top"]}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFF" />
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color="#2E7D32" />
          <Text style={s.loadingText}>Loading community...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={["top"]}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF" />

      {/* header */}
      <View style={s.header}>
        <View>
          <Text style={s.headerTitle}>{"\u{1F30D}"} Explore</Text>
          <Text style={s.headerSub}>Community & city impact</Text>
        </View>
        <TouchableOpacity
          style={s.shareBtn}
          onPress={() => setShowShareModal(true)}
          activeOpacity={0.8}
        >
          <Text style={s.shareBtnIcon}>{"\u270D\uFE0F"}</Text>
          <Text style={s.shareBtnText}>Share</Text>
        </TouchableOpacity>
      </View>

      {/* tabs */}
      <View style={s.tabBar}>
        <View style={s.tabContainer}>
          {[
            { label: "Feed", icon: "\u{1F4AC}" },
            { label: "Cities", icon: "\u{1F3D9}\u{FE0F}" },
            { label: "Trending", icon: "\u{1F525}" },
          ].map((tab, i) => (
            <TouchableOpacity
              key={i}
              style={s.tab}
              onPress={() => switchTab(i)}
              activeOpacity={0.7}
            >
              <Text style={[s.tabIcon, activeTab === i && s.tabIconActive]}>
                {tab.icon}
              </Text>
              <Text style={[s.tabLabel, activeTab === i && s.tabLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
          <Animated.View
            style={[
              s.tabIndicator,
              {
                width: tabWidth,
                transform: [{ translateX: indicatorTranslate }],
              },
            ]}
          />
        </View>
      </View>

      {/* tab content */}
      <ScrollView
        showsVerticalScrollIndicator={false}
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
        contentContainerStyle={{ paddingBottom: rs(30) }}
      >
        {activeTab === 0 && (
          <FeedTab
            posts={feedPosts}
            filter={feedFilter}
            userCity={userCity}
            onFilterChange={toggleFeedFilter}
            onReact={handleReact}
            currentUserId={userId}
          />
        )}
        {activeTab === 1 && <CitiesTab cities={cityData} userCity={userCity} />}
        {activeTab === 2 && (
          <TrendingTab trending={trending} userCity={userCity} />
        )}
      </ScrollView>

      {/* share modal */}
      <ShareModal
        visible={showShareModal}
        onClose={() => setShowShareModal(false)}
        onSubmit={handleShare}
      />
    </SafeAreaView>
  );
}

// feed tab
function FeedTab({
  posts,
  filter,
  userCity,
  onFilterChange,
  onReact,
  currentUserId,
}) {
  return (
    <View>
      {/* Filter row */}
      <View style={ft.filterRow}>
        <TouchableOpacity
          style={[ft.filterBtn, filter === "city" && ft.filterBtnActive]}
          onPress={() => onFilterChange("city")}
        >
          <Text
            style={[ft.filterText, filter === "city" && ft.filterTextActive]}
          >
            {"\u{1F4CD}"} {userCity}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[ft.filterBtn, filter === "all" && ft.filterBtnActive]}
          onPress={() => onFilterChange("all")}
        >
          <Text
            style={[ft.filterText, filter === "all" && ft.filterTextActive]}
          >
            {"\u{1F30D}"} All UAE
          </Text>
        </TouchableOpacity>
      </View>

      {/* Posts */}
      {posts.length > 0 ? (
        posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onReact={onReact}
            currentUserId={currentUserId}
          />
        ))
      ) : (
        <View style={ft.empty}>
          <Text style={ft.emptyEmoji}>{"\u{1F331}"}</Text>
          <Text style={ft.emptyTitle}>
            No posts yet in {filter === "city" ? userCity : "the UAE"}
          </Text>
          <Text style={ft.emptyText}>
            Be the first to share! Tap the Share button above to post an eco tip
            or celebrate a green win.
          </Text>
        </View>
      )}
    </View>
  );
}

// cities tab
function CitiesTab({ cities, userCity }) {
  // Find user's city rank
  const myCityData = cities.find((c) => c.city === userCity);
  const myCityRank = myCityData ? cities.indexOf(myCityData) + 1 : null;
  const totalSaved = cities.reduce((s, c) => s + c.totalCarbonSaved, 0);

  return (
    <View>
      {/* UAE Summary */}
      <View style={ct.summaryCard}>
        <Text style={ct.summaryTitle}>
          {"\u{1F1E6}\u{1F1EA}"} UAE This Week
        </Text>
        <View style={ct.summaryRow}>
          <View style={ct.summaryItem}>
            <Text style={ct.summaryNum}>{totalSaved.toFixed(0)}</Text>
            <Text style={ct.summaryLbl}>kg CO{"\u2082"} saved</Text>
          </View>
          <View style={ct.summaryDivider} />
          <View style={ct.summaryItem}>
            <Text style={ct.summaryNum}>{cities.length}</Text>
            <Text style={ct.summaryLbl}>cities active</Text>
          </View>
          <View style={ct.summaryDivider} />
          <View style={ct.summaryItem}>
            <Text style={ct.summaryNum}>
              {cities.reduce((s, c) => s + c.activeUsers, 0)}
            </Text>
            <Text style={ct.summaryLbl}>eco warriors</Text>
          </View>
        </View>
        {myCityRank && (
          <View style={ct.myRankPill}>
            <Text style={ct.myRankText}>
              {userCity} is ranked #{myCityRank} of {cities.length} cities
            </Text>
          </View>
        )}
      </View>

      {/* City rankings */}
      <View style={ct.sectionHeader}>
        <Text style={ct.sectionTitle}>City Rankings</Text>
        <Text style={ct.sectionSub}>By total CO{"\u2082"} saved this week</Text>
      </View>

      {cities.length > 0 ? (
        <View style={ct.listCard}>
          {cities.map((city, i) => (
            <CityCard
              key={city.city}
              city={city}
              rank={i + 1}
              userCity={userCity}
            />
          ))}
        </View>
      ) : (
        <View style={ft.empty}>
          <Text style={ft.emptyEmoji}>{"\u{1F30D}"}</Text>
          <Text style={ft.emptyTitle}>No city data yet this week</Text>
          <Text style={ft.emptyText}>
            Log your habits to put your city on the map!
          </Text>
        </View>
      )}
    </View>
  );
}

// trending tab
function TrendingTab({ trending, userCity }) {
  return (
    <View>
      {/* Trending habits */}
      <View style={tt.sectionHeader}>
        <Text style={tt.sectionIcon}>{"\u{1F525}"}</Text>
        <View>
          <Text style={tt.sectionTitle}>Trending in {userCity}</Text>
          <Text style={tt.sectionSub}>
            Most popular eco activities this week
          </Text>
        </View>
      </View>

      {trending.habits.length > 0 ? (
        <View style={tt.listCard}>
          {trending.habits.map((item, i) => (
            <TrendingPill key={item.activity} item={item} index={i} />
          ))}
        </View>
      ) : (
        <View style={ft.empty}>
          <Text style={ft.emptyEmoji}>{"\u{1F525}"}</Text>
          <Text style={ft.emptyTitle}>No trending data yet</Text>
          <Text style={ft.emptyText}>
            Start logging habits to see what's popular in {userCity}!
          </Text>
        </View>
      )}

      {/* Quick facts */}
      <View style={tt.sectionHeader}>
        <Text style={tt.sectionIcon}>{"\u{1F4A1}"}</Text>
        <View>
          <Text style={tt.sectionTitle}>Did You Know?</Text>
          <Text style={tt.sectionSub}>Quick eco facts</Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={tt.factsScroll}
      >
        {ECO_FACTS.map((fact, i) => (
          <View key={i} style={[tt.factCard, { backgroundColor: fact.bg }]}>
            <Text style={tt.factEmoji}>{fact.emoji}</Text>
            <Text style={[tt.factTitle, { color: fact.color }]}>
              {fact.title}
            </Text>
            <Text style={tt.factBody}>{fact.body}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

// eco facts
const ECO_FACTS = [
  {
    emoji: "\u{1F333}",
    title: "Trees & Carbon",
    body: "One tree absorbs ~22 kg of CO\u2082 per year. Planting 10 trees offsets the average UAE resident's monthly footprint.",
    bg: "#E8F5E9",
    color: "#1B5E20",
  },
  {
    emoji: "\u{1F68C}",
    title: "Public Transport",
    body: "Taking the metro instead of driving just 5 days a week saves ~130 kg of CO\u2082 per month.",
    bg: "#E3F2FD",
    color: "#1565C0",
  },
  {
    emoji: "\u{1F957}",
    title: "Plant-Based Diet",
    body: "Going vegetarian for one day a week saves the same CO\u2082 as not driving for 3 months.",
    bg: "#F3E5F5",
    color: "#6A1B9A",
  },
  {
    emoji: "\u{26A1}",
    title: "UAE Solar Power",
    body: "The UAE's Mohammed bin Rashid Solar Park will offset 6.5 million tonnes of CO\u2082 annually when complete.",
    bg: "#FFF8E1",
    color: "#E65100",
  },
  {
    emoji: "\u{267B}\u{FE0F}",
    title: "Recycling Impact",
    body: "Recycling one aluminium can saves enough energy to power a TV for 3 hours.",
    bg: "#FCE4EC",
    color: "#C62828",
  },
];

// styles
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F8FA" },
  loadingWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: rs(12),
  },
  loadingText: { fontSize: rs(14), color: "#9E9E9E" },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: rs(20),
    paddingTop: rs(14),
    paddingBottom: rs(12),
    backgroundColor: "#FFF",
  },
  headerTitle: {
    fontSize: rs(22),
    fontWeight: "800",
    color: "#1B1B1B",
    letterSpacing: -0.3,
  },
  headerSub: { fontSize: rs(12), color: "#9E9E9E", marginTop: rs(2) },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    paddingHorizontal: rs(14),
    paddingVertical: rs(8),
    borderRadius: rs(20),
    gap: rs(4),
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  shareBtnIcon: { fontSize: rs(14) },
  shareBtnText: { fontSize: rs(13), fontWeight: "700", color: "#2E7D32" },

  tabBar: {
    backgroundColor: "#FFF",
    paddingHorizontal: rs(20),
    paddingBottom: rs(4),
  },
  tabContainer: { flexDirection: "row", position: "relative" },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: rs(10),
    flexDirection: "row",
    justifyContent: "center",
    gap: rs(4),
  },
  tabIcon: { fontSize: rs(14), opacity: 0.4 },
  tabIconActive: { opacity: 1 },
  tabLabel: { fontSize: rs(13), color: "#BDBDBD", fontWeight: "600" },
  tabLabelActive: { color: "#2E7D32", fontWeight: "800" },
  tabIndicator: {
    position: "absolute",
    bottom: 0,
    height: rs(3),
    backgroundColor: "#2E7D32",
    borderRadius: rs(2),
  },
});

// post card styles
const pc = StyleSheet.create({
  card: {
    backgroundColor: "#FFF",
    marginHorizontal: rs(16),
    marginTop: rs(10),
    borderRadius: rs(18),
    padding: rs(16),
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  header: { flexDirection: "row", alignItems: "center", marginBottom: rs(12) },
  avatar: {
    width: rs(38),
    height: rs(38),
    borderRadius: rs(19),
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: { fontSize: rs(13), fontWeight: "800" },
  headerInfo: { flex: 1, marginLeft: rs(10) },
  authorName: { fontSize: rs(14), fontWeight: "700", color: "#1B1B1B" },
  meta: { fontSize: rs(11), color: "#BDBDBD", marginTop: rs(1) },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: rs(8),
    paddingVertical: rs(4),
    borderRadius: rs(10),
    gap: rs(3),
  },
  typeBadgeIcon: { fontSize: rs(10) },
  typeBadgeText: { fontSize: rs(10), fontWeight: "700" },

  content: {
    fontSize: rs(14),
    color: "#333",
    lineHeight: rs(21),
    marginBottom: rs(10),
  },

  impactRow: { flexDirection: "row", gap: rs(8), marginBottom: rs(10) },
  impactChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E8F5E9",
    paddingHorizontal: rs(10),
    paddingVertical: rs(5),
    borderRadius: rs(10),
    gap: rs(4),
  },
  impactIcon: { fontSize: rs(12) },
  coinEmoji: { fontSize: rs(14), lineHeight: rs(18), includeFontPadding: false },
  impactVal: { fontSize: rs(11), fontWeight: "700", color: "#2E7D32" },

  actionRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#F5F5F5",
    paddingTop: rs(10),
  },
  reactBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: rs(16),
    paddingVertical: rs(10),
    borderRadius: rs(16),
    gap: rs(6),
    minHeight: rs(40),
  },
  reactBtnActive: { backgroundColor: "#E8F5E9" },
  reactIcon: { fontSize: rs(16) },
  reactCount: { fontSize: rs(13), color: "#9E9E9E", fontWeight: "600" },
});

// feed tab styles
const ft = StyleSheet.create({
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: rs(16),
    paddingTop: rs(14),
    paddingBottom: rs(4),
    gap: rs(8),
  },
  filterBtn: {
    paddingHorizontal: rs(14),
    paddingVertical: rs(8),
    borderRadius: rs(20),
    backgroundColor: "#F0F0F0",
  },
  filterBtnActive: { backgroundColor: "#2E7D32" },
  filterText: { fontSize: rs(12), fontWeight: "600", color: "#757575" },
  filterTextActive: { color: "#FFF" },

  empty: {
    marginHorizontal: rs(16),
    marginTop: rs(30),
    backgroundColor: "#FFF",
    borderRadius: rs(20),
    padding: rs(30),
    alignItems: "center",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  emptyEmoji: { fontSize: rs(40), marginBottom: rs(12) },
  emptyTitle: {
    fontSize: rs(15),
    fontWeight: "700",
    color: "#333",
    marginBottom: rs(6),
  },
  emptyText: {
    fontSize: rs(12),
    color: "#9E9E9E",
    textAlign: "center",
    lineHeight: rs(18),
  },
});

// city comparison styles
const cc = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: rs(14),
    paddingVertical: rs(14),
    borderBottomWidth: 1,
    borderBottomColor: "#F5F5F5",
  },
  rowHighlight: { backgroundColor: "#F1F8E9" },
  rank: {
    width: rs(32),
    fontSize: rs(16),
    textAlign: "center",
    fontWeight: "700",
    color: "#9E9E9E",
  },
  emoji: { fontSize: rs(22), marginRight: rs(10) },
  info: { flex: 1 },
  cityName: {
    fontSize: rs(14),
    fontWeight: "700",
    color: "#222",
    marginBottom: rs(4),
  },
  barTrack: {
    height: rs(6),
    backgroundColor: "#F0F0F0",
    borderRadius: rs(3),
    overflow: "hidden",
    marginBottom: rs(4),
  },
  barFill: { height: "100%", backgroundColor: "#66BB6A", borderRadius: rs(3) },
  stats: { fontSize: rs(10), color: "#BDBDBD" },
  avgBox: { alignItems: "center", marginLeft: rs(10) },
  avgNum: { fontSize: rs(16), fontWeight: "800", color: "#2E7D32" },
  avgLbl: { fontSize: rs(9), color: "#9E9E9E" },
});

// cities tab styles
const ct = StyleSheet.create({
  summaryCard: {
    margin: rs(16),
    backgroundColor: "#FFF",
    borderRadius: rs(20),
    padding: rs(18),
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  summaryTitle: {
    fontSize: rs(16),
    fontWeight: "800",
    color: "#1B1B1B",
    marginBottom: rs(14),
  },
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryNum: { fontSize: rs(20), fontWeight: "800", color: "#2E7D32" },
  summaryLbl: {
    fontSize: rs(10),
    color: "#9E9E9E",
    marginTop: rs(3),
    textAlign: "center",
  },
  summaryDivider: {
    width: 1,
    backgroundColor: "#F0F0F0",
    alignSelf: "stretch",
  },
  myRankPill: {
    backgroundColor: "#E8F5E9",
    borderRadius: rs(12),
    paddingVertical: rs(8),
    paddingHorizontal: rs(14),
    marginTop: rs(14),
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#C8E6C9",
  },
  myRankText: { fontSize: rs(12), fontWeight: "700", color: "#2E7D32" },

  sectionHeader: {
    paddingHorizontal: rs(20),
    marginTop: rs(6),
    marginBottom: rs(10),
  },
  sectionTitle: { fontSize: rs(16), fontWeight: "800", color: "#1B1B1B" },
  sectionSub: { fontSize: rs(11), color: "#BDBDBD", marginTop: rs(2) },

  listCard: {
    marginHorizontal: rs(16),
    backgroundColor: "#FFF",
    borderRadius: rs(20),
    overflow: "hidden",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
});

// trending pill styles
const tp = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: rs(14),
    paddingVertical: rs(14),
    borderBottomWidth: 1,
    borderBottomColor: "#F5F5F5",
  },
  rankCircle: {
    width: rs(26),
    height: rs(26),
    borderRadius: rs(13),
    backgroundColor: "#E8F5E9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: rs(10),
  },
  rankText: { fontSize: rs(12), fontWeight: "800", color: "#2E7D32" },
  icon: { fontSize: rs(20), marginRight: rs(10) },
  info: { flex: 1 },
  name: { fontSize: rs(14), fontWeight: "700", color: "#222" },
  sub: { fontSize: rs(11), color: "#BDBDBD", marginTop: rs(2) },
});

// trending tab styles
const tt = StyleSheet.create({
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: rs(20),
    paddingTop: rs(18),
    paddingBottom: rs(10),
    gap: rs(10),
  },
  sectionIcon: { fontSize: rs(24) },
  sectionTitle: { fontSize: rs(16), fontWeight: "800", color: "#1B1B1B" },
  sectionSub: { fontSize: rs(11), color: "#BDBDBD", marginTop: rs(1) },

  listCard: {
    marginHorizontal: rs(16),
    backgroundColor: "#FFF",
    borderRadius: rs(20),
    overflow: "hidden",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },

  factsScroll: { paddingHorizontal: rs(16), paddingBottom: rs(4), gap: rs(10) },
  factCard: { width: rs(200), borderRadius: rs(18), padding: rs(16) },
  factEmoji: { fontSize: rs(28), marginBottom: rs(8) },
  factTitle: { fontSize: rs(13), fontWeight: "800", marginBottom: rs(6) },
  factBody: { fontSize: rs(11), color: "#555", lineHeight: rs(17) },
});

// share modal styles
const sm = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    backgroundColor: "#FFF",
    borderTopLeftRadius: rs(24),
    borderTopRightRadius: rs(24),
    padding: rs(20),
    paddingBottom: rs(34),
  },
  handle: {
    width: rs(40),
    height: rs(4),
    backgroundColor: "#E0E0E0",
    borderRadius: rs(2),
    alignSelf: "center",
    marginBottom: rs(16),
  },
  title: {
    fontSize: rs(18),
    fontWeight: "800",
    color: "#1B1B1B",
    marginBottom: rs(4),
  },
  subtitle: { fontSize: rs(12), color: "#9E9E9E", marginBottom: rs(16) },

  typeRow: { flexDirection: "row", gap: rs(8), marginBottom: rs(16) },
  typeBtn: {
    paddingHorizontal: rs(14),
    paddingVertical: rs(8),
    borderRadius: rs(20),
    borderWidth: 1.5,
    borderColor: "#E0E0E0",
  },
  typeBtnText: { fontSize: rs(12), color: "#757575" },

  input: {
    backgroundColor: "#F7F8FA",
    borderRadius: rs(16),
    padding: rs(14),
    fontSize: rs(14),
    color: "#333",
    minHeight: rs(100),
    lineHeight: rs(21),
    borderWidth: 1,
    borderColor: "#EEEEEE",
  },
  charCount: {
    fontSize: rs(10),
    color: "#BDBDBD",
    textAlign: "right",
    marginTop: rs(6),
    marginBottom: rs(16),
  },

  actions: { flexDirection: "row", gap: rs(10) },
  cancelBtn: {
    flex: 1,
    paddingVertical: rs(14),
    borderRadius: rs(14),
    backgroundColor: "#F0F0F0",
    alignItems: "center",
  },
  cancelText: { fontSize: rs(14), fontWeight: "700", color: "#757575" },
  postBtn: {
    flex: 2,
    paddingVertical: rs(14),
    borderRadius: rs(14),
    backgroundColor: "#2E7D32",
    alignItems: "center",
  },
  postText: { fontSize: rs(14), fontWeight: "800", color: "#FFF" },
});
