// api.js (config)
// auto detects the backend server ip from expo so it works on both
// emulator and physical devices without hardcoding localhost
// backend runs on port 5001, ml flask server on port 5000

import Constants from "expo-constants";

// expo gives us the dev machine ip through debuggerHost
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
