import Constants from "expo-constants";

// Auto-detect the dev server host from Expo.
// On a physical device this resolves to your machine's LAN IP.
// On an emulator it resolves to localhost / 10.0.2.2.
// In production, replace this with your real server URL.
const debuggerHost = Constants.expoConfig?.hostUri // SDK 49+
  ?? Constants.manifest2?.extra?.expoGo?.debuggerHost
  ?? Constants.manifest?.debuggerHost
  ?? "";
const API_HOST = debuggerHost.split(":")[0] || "localhost";

export const API_BASE_URL = `http://${API_HOST}:5001/api`;
export const ML_BASE_URL = `http://${API_HOST}:5000`;
