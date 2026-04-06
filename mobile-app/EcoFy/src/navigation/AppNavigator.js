// AppNavigator.js
// main navigation setup for the whole app
// has two layers: a stack navigator for auth/onboarding screens
// and a bottom tab navigator for the 5 main tabs (home, map, challenges, explore, profile)
// on startup it checks if user has a token and if onboarding is done to pick the right initial screen

import React, { useEffect, useState, useRef } from "react";
import { View, Text, ActivityIndicator, StyleSheet } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import { setNavigationRef } from "../services/api";
import AccountBlockedScreen from "../screens/AccountBlockedScreen";
import WelcomeScreen from "../screens/WelcomeScreen";
import LoginScreen from "../screens/LoginScreen";
import SignupScreen from "../screens/SignupScreen";
import CitySelectionScreen from "../screens/CitySelectionScreen";
import DietaryPreferenceScreen from "../screens/DietaryPreferenceScreen";
import UserTypeScreen from "../screens/UserTypeScreen";
import LocationPermissionScreen from "../screens/LocationPermissionScreen";
import DashboardScreen from "../screens/DashboardScreen";
import ProfileScreen from "../screens/ProfileScreen";
import WeeklyChartScreen from "../screens/WeeklyChartScreen";
import CustomHabitScreen from "../screens/CustomHabitScreen";
import MapScreen from "../screens/MapScreen";
import ChallengesListScreen from "../screens/ChallengesListScreen";
import ExploreScreen from "../screens/ExploreScreen";
import TokensWalletScreen from "../screens/TokensWalletScreen";
import MarketplaceScreen from "../screens/MarketplaceScreen";
import CarbonFutureScreen from "../screens/CarbonFutureScreen";
import storage from "../utils/storage";
import { scale as rs } from "../utils/responsive";

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// custom tab bar icon with emoji + label, highlights when focused
const TabIcon = ({ icon, label, focused }) => (
  <View style={{ alignItems: "center", paddingTop: rs(4) }}>
    <Text style={{ fontSize: rs(22), opacity: focused ? 1 : 0.45 }}>
      {icon}
    </Text>
    <Text
      style={{
        fontSize: rs(10),
        fontWeight: focused ? "700" : "400",
        color: focused ? "#2E7D32" : "#9E9E9E",
        marginTop: rs(2),
        letterSpacing: 0.3,
      }}
    >
      {label}
    </Text>
  </View>
);

// the 5 main tabs that show after login: home, map, challenges, explore, profile
function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          height: rs(64),
          paddingBottom: rs(8),
          paddingTop: rs(4),
          backgroundColor: "#FFFFFF",
          borderTopColor: "#E0E0E0",
          borderTopWidth: 1,
          elevation: 10,
          shadowColor: "#000",
          shadowOpacity: 0.1,
          shadowRadius: 8,
        },
        tabBarShowLabel: false,
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="🏠" label="Home" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Map"
        component={MapScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="🗺️" label="Map" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="ChallengesList"
        component={ChallengesListScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="🏆" label="Challenges" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Explore"
        component={ExploreScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="🌿" label="Explore" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="👤" label="Profile" focused={focused} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const [isLoading, setIsLoading] = useState(true);
  const [initialRoute, setInitialRoute] = useState("Welcome");

  const navRef = useRef(null);

  useEffect(() => {
    checkInitialRoute();
  }, []);

  useEffect(() => {
    if (navRef.current) {
      setNavigationRef(navRef.current);
    }
  }, [navRef.current]);

  // decides where to send the user when the app opens
  // no token = welcome screen, token but no onboarding = city selection, otherwise main tabs
  const checkInitialRoute = async () => {
    try {
      const token = await storage.getToken();
      const onboardingComplete =
        await storage.getUserData("onboardingComplete");

      if (!token) {
        setInitialRoute("Welcome");
        return;
      }

      if (onboardingComplete === "false") {
        setInitialRoute("CitySelection");
      } else {
        setInitialRoute("Main");
      }
    } catch (error) {
      setInitialRoute("Welcome");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.splash}>
        <Text style={styles.splashEmoji}>🌍</Text>
        <Text style={styles.splashBrand}>EcoFy</Text>
        <Text style={styles.splashTagline}>UAE Carbon Tracker</Text>
        <ActivityIndicator
          size="small"
          color="#FFFFFF"
          style={{ marginTop: rs(28) }}
        />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navRef}>
      <Stack.Navigator
        screenOptions={{ headerShown: false }}
        initialRouteName={initialRoute}
      >
        <Stack.Screen name="AccountBlocked" component={AccountBlockedScreen} />
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Signup" component={SignupScreen} />
        <Stack.Screen name="CitySelection" component={CitySelectionScreen} />
        <Stack.Screen
          name="CarbonFuture"
          component={CarbonFutureScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="DietaryPreference"
          component={DietaryPreferenceScreen}
        />
        <Stack.Screen name="UserType" component={UserTypeScreen} />
        <Stack.Screen
          name="LocationPermission"
          component={LocationPermissionScreen}
        />
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="CustomHabit" component={CustomHabitScreen} />
        <Stack.Screen name="WeeklyChart" component={WeeklyChartScreen} />
        <Stack.Screen name="TokensWallet" component={TokensWalletScreen} />
        <Stack.Screen name="Marketplace" component={MarketplaceScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: "#2E7D32",
    justifyContent: "center",
    alignItems: "center",
  },
  splashEmoji: { fontSize: rs(68), marginBottom: rs(12) },
  splashBrand: {
    fontSize: rs(36),
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.5,
    marginBottom: rs(4),
  },
  splashTagline: {
    fontSize: rs(13),
    color: "rgba(255,255,255,0.65)",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
});
