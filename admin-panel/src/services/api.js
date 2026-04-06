// api.js: handles all the HTTP requests from admin panel to our backend
// uses axios with interceptors for auth token management

import axios from "axios";

// backend runs on port 5001, this picks up the current hostname automatically
const API_HOST = window.location.hostname || "localhost";
const API_BASE_URL = `http://${API_HOST}:5001/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// attach JWT token to every request so the backend can verify the admin
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("adminToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

//  401 back= token is expired so force logout and redirect to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("adminToken");
      localStorage.removeItem("adminUser");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

// admin login: stores the token and admin info in localStorage on success
export const adminLogin = async (username, password) => {
  const response = await api.post("/admin/auth/login", { username, password });
  if (response.data.data?.accessToken) {
    localStorage.setItem("adminToken", response.data.data.accessToken);
    localStorage.setItem("adminUser", JSON.stringify(response.data.data.admin));
  }
  return response.data;
};

export const adminLogout = () => {
  localStorage.removeItem("adminToken");
  localStorage.removeItem("adminUser");
};

export const getAdminProfile = async () => {
  const response = await api.get("/admin/auth/profile");
  return response.data;
};

// analytics endpoints: used by Dashboard and Analytics pages
export const getGlobalAnalytics = async () => {
  const response = await api.get("/admin/analytics/global");
  return response.data;
};

export const getCityAnalytics = async () => {
  const response = await api.get("/admin/analytics/cities");
  return response.data;
};

export const getRealTimeAnalytics = async () => {
  const response = await api.get("/admin/analytics/real-time");
  return response.data;
};

export const getChallengeAnalytics = async () => {
  const response = await api.get("/admin/analytics/challenges");
  return response.data;
};

export const getUserGrowthChart = async () => {
  const response = await api.get("/admin/analytics/charts/user-growth");
  return response.data;
};

export const getCarbonImpactChart = async () => {
  const response = await api.get("/admin/analytics/charts/carbon-impact");
  return response.data;
};

// user management: fetching, searching, banning, suspending users
export const getAllUsers = async (page = 1, limit = 20) => {
  const response = await api.get(`/admin/users?page=${page}&limit=${limit}`);
  return response.data;
};

export const searchUsers = async (query) => {
  const response = await api.get(
    `/admin/users/search?q=${encodeURIComponent(query)}`,
  );
  return response.data;
};

export const getUserDetails = async (userId) => {
  const response = await api.get(`/admin/users/${userId}`);
  return response.data;
};

export const banUser = async (userId, reason) => {
  const response = await api.post(`/admin/users/${userId}/ban`, { reason });
  return response.data;
};

export const suspendUser = async (userId, reason, durationDays = 7) => {
  const response = await api.post(`/admin/users/${userId}/suspend`, {
    reason,
    duration_days: durationDays,
  });
  return response.data;
};

export const unbanUser = async (userId) => {
  const response = await api.post(`/admin/users/${userId}/unban`);
  return response.data;
};

// fraud detection: alerts come from the ML engine's fraud detection model
export const getFraudAlerts = async (status = "", severity = "") => {
  const params = new URLSearchParams();
  if (status) params.append("status", status);
  if (severity) params.append("severity", severity);
  const response = await api.get(`/admin/fraud/alerts?${params.toString()}`);
  return response.data;
};

export const getFraudAlertDetails = async (alertId) => {
  const response = await api.get(`/admin/fraud/alerts/${alertId}`);
  return response.data;
};

export const resolveFraudAlert = async (
  alertId,
  resolution,
  notes,
  userAction = "none",
  suspensionDays = 7,
) => {
  const response = await api.post(`/admin/fraud/resolve/${alertId}`, {
    resolution,
    notes,
    user_action: userAction,
    suspension_days: suspensionDays,
  });
  return response.data;
};

export const manualFraudCheck = async (userId) => {
  const response = await api.post(`/admin/fraud/check-user/${userId}`);
  return response.data;
};

export const getFraudStatistics = async () => {
  const response = await api.get("/admin/fraud/statistics");
  return response.data;
};

// challenge CRUD: admins can create, edit and delete eco challenges
export const getAllChallenges = async () => {
  const response = await api.get("/admin/challenges");
  return response.data;
};

export const createChallenge = async (challengeData) => {
  const response = await api.post("/admin/challenges", challengeData);
  return response.data;
};

export const updateChallenge = async (challengeId, challengeData) => {
  const response = await api.put(
    `/admin/challenges/${challengeId}`,
    challengeData,
  );
  return response.data;
};

export const deleteChallenge = async (challengeId) => {
  const response = await api.delete(`/admin/challenges/${challengeId}`);
  return response.data;
};

export default api;
