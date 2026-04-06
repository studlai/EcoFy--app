// Dashboard.js: main landing page after login
// displays key metrics (users, carbon saved, challenges) and charts
// data is fetched from multiple analytics endpoints in parallel

import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  Grid,
  Paper,
  Typography,
  CircularProgress,
  Alert,
} from "@mui/material";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import PeopleIcon from "@mui/icons-material/People";
import Co2Icon from "@mui/icons-material/Co2";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import StatCard from "../components/StatCard";
import {
  getGlobalAnalytics,
  getCityAnalytics,
  getUserGrowthChart,
} from "../services/api";

// colors for the pie chart slices (city distribution)
const COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6"];

const Dashboard = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [overview, setOverview] = useState(null);
  const [engagement, setEngagement] = useState(null);
  const [cityData, setCityData] = useState([]);
  const [userGrowth, setUserGrowth] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  // fetch all dashboard data at once using Promise.allSettled
  // so if one API fails the others still load
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");
      const [analyticsRes, citiesRes, growthRes] = await Promise.allSettled([
        getGlobalAnalytics(),
        getCityAnalytics(),
        getUserGrowthChart(),
      ]);

      if (analyticsRes.status === "fulfilled") {
        setOverview(analyticsRes.value.data?.overview || null);
        setEngagement(analyticsRes.value.data?.engagement || null);
      }
      if (citiesRes.status === "fulfilled") {
        setCityData(citiesRes.value.data?.cities || []);
      }
      if (growthRes.status === "fulfilled") {
        const raw = growthRes.value.data?.chart_data || [];
        setUserGrowth(
          raw.map((d) => ({
            ...d,
            date: new Date(d.date).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            }),
          })),
        );
      }
    } catch (err) {
      setError("Failed to load dashboard data.");
      console.error("Error fetching data:", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="80vh"
      >
        <CircularProgress size={60} />
      </Box>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom sx={{ mb: 3, fontWeight: "bold" }}>
        Dashboard Overview
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Users"
            value={
              overview?.total_users != null
                ? Number(overview.total_users).toLocaleString()
                : "0"
            }
            color="#22c55e"
            icon={PeopleIcon}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Carbon Saved"
            value={`${overview?.total_carbon_saved_kg != null ? Number(overview.total_carbon_saved_kg).toLocaleString() : "0"} kg`}
            color="#3b82f6"
            icon={Co2Icon}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Active Users"
            value={
              overview?.active_users != null
                ? Number(overview.active_users).toLocaleString()
                : "0"
            }
            trend={engagement ? "up" : undefined}
            trendValue={
              engagement ? `${engagement.active_user_rate}% active` : undefined
            }
            color="#f59e0b"
            icon={TrendingUpIcon}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Challenges Completed"
            value={
              overview?.challenges_completed != null
                ? Number(overview.challenges_completed).toLocaleString()
                : "0"
            }
            color="#8b5cf6"
            icon={EmojiEventsIcon}
          />
        </Grid>
      </Grid>

      {/* Stats Row */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Habits Logged"
            value={
              overview?.total_habits_logged != null
                ? Number(overview.total_habits_logged).toLocaleString()
                : "0"
            }
            color="#06b6d4"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Verified Habits"
            value={
              overview?.verified_habits != null
                ? Number(overview.verified_habits).toLocaleString()
                : "0"
            }
            color="#10b981"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Eco Tokens Distributed"
            value={
              overview?.total_eco_tokens != null
                ? Number(overview.total_eco_tokens).toLocaleString()
                : "0"
            }
            color="#f97316"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="New Users (30 days)"
            value={
              overview?.new_users_last_30_days != null
                ? Number(overview.new_users_last_30_days).toLocaleString()
                : "0"
            }
            color="#a855f7"
          />
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={3}>
        {/* User Growth Chart */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              User Growth (Last 30 Days)
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={userGrowth}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="new_users"
                  stroke="#22c55e"
                  strokeWidth={2}
                  name="New Users"
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        {/* City Distribution */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Users by City
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={cityData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ city, percent }) =>
                    `${city}: ${(percent * 100).toFixed(0)}%`
                  }
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="total_users"
                  nameKey="city"
                >
                  {cityData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        {/* Carbon Saved by City */}
        <Grid item xs={12}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Carbon Impact by City (kg CO2)
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={cityData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="city" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="carbon_saved_kg"
                  fill="#22c55e"
                  name="Carbon Saved (kg)"
                />
                <Bar dataKey="total_tokens" fill="#3b82f6" name="Eco Tokens" />
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Dashboard;
