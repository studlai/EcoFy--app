// api.js
// centralized api client for all backend requests
// handles auth token injection, 401 auto logout, and banned account redirects
// all screen components import from here instead of calling axios directly

import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_BASE_URL } from "../config/api";

// base axios instance with 10s timeout, all requests go through this
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

// request interceptor: attaches the jwt token to every outgoing request
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem("authToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// we need access to navigation from outside react components
// so the response interceptor can redirect banned users to the blocked screen
let navigationRef = null;
export const setNavigationRef = (ref) => {
  navigationRef = ref;
};

// response interceptor: handles expired tokens and banned accounts globally
// so individual screens dont have to check for these every time
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // 401 means token expired or invalid, clear it so user gets sent to login
    if (error.response?.status === 401) {
      await AsyncStorage.removeItem("authToken");
    }

    // Handle banned/suspended accounts
    if (error.response?.status === 403) {
      const data = error.response.data;
      if (data?.account_status === "banned" || data?.account_status === "suspended") {
        if (navigationRef) {
          navigationRef.reset({
            index: 0,
            routes: [{
              name: "AccountBlocked",
              params: {
                account_status: data.account_status,
                message: data.message,
                suspended_until: data.suspended_until || null,
              },
            }],
          });
        }
      }
    }

    return Promise.reject(error);
  },
);

// backend wraps responses in { data: { ... } } sometimes, this normalizes it
const unwrap = (responseData) => {
  const inner = responseData?.data ?? responseData;
  return {
    ...inner,
    token: inner.accessToken ?? inner.token ?? null,
  };
};

// auth endpoints: register, login, get/update profile
export const authAPI = {
  register: async (userData) => {
    const response = await api.post("/auth/register", userData);
    return unwrap(response.data);
  },

  login: async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    return unwrap(response.data);
  },

  getProfile: async () => {
    const response = await api.get("/auth/profile");
    return { user: response.data?.data ?? response.data };
  },

  updateProfile: async (updates) => {
    const response = await api.put("/auth/profile", updates);
    return response.data?.data ?? response.data;
  },
};

// habit endpoints: log a habit, get history, daily and weekly summaries
export const habitsAPI = {
  logHabit: async (habitData) => {
    const response = await api.post("/habits/log", habitData);
    return response.data?.data ?? response.data;
  },

  getUserHabits: async () => {
    const response = await api.get("/habits/history");
    return response.data?.data ?? response.data;
  },

  getDailyScore: async () => {
    const response = await api.get("/habits/daily-summary");
    return response.data?.data ?? response.data;
  },

  getWeeklySummary: async () => {
    const response = await api.get("/habits/weekly-summary");
    return response.data?.data ?? response.data;
  },
};

export default api;
