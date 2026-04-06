// Analytics.js - detailed analytics page with real-time stats and charts
// shows user growth trends, carbon impact over time, and recent user activity

import React, { useState, useEffect } from "react";
import {
  Box,
  Container,
  Grid,
  Paper,
  Typography,
  CircularProgress,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from "@mui/material";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import PeopleIcon from "@mui/icons-material/People";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import Co2Icon from "@mui/icons-material/Co2";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import StatCard from "../components/StatCard";
import {
  getRealTimeAnalytics,
  getChallengeAnalytics,
  getUserGrowthChart,
  getCarbonImpactChart,
} from "../services/api";

const Analytics = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [realTime, setRealTime] = useState(null);
  const [, setChallengeStats] = useState(null);
  const [userGrowth, setUserGrowth] = useState([]);
  const [carbonImpact, setCarbonImpact] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  // load all analytics data in parallel, each request handled independently
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");
      const [rtRes, chRes, ugRes, ciRes] = await Promise.allSettled([
        getRealTimeAnalytics(),
        getChallengeAnalytics(),
        getUserGrowthChart(),
        getCarbonImpactChart(),
      ]);

      if (rtRes.status === "fulfilled") {
        setRealTime(rtRes.value.data || null);
      }
      if (chRes.status === "fulfilled") {
        setChallengeStats(chRes.value.data || null);
      }
      if (ugRes.status === "fulfilled") {
        const raw = ugRes.value.data?.chart_data || [];
        setUserGrowth(
          raw.map((d) => ({
            ...d,
            date: new Date(d.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          })),
        );
      }
      if (ciRes.status === "fulfilled") {
        const raw = ciRes.value.data?.chart_data || [];
        setCarbonImpact(
          raw.map((d) => ({
            ...d,
            date: new Date(d.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
            carbon_saved_kg: parseFloat(d.carbon_saved_kg) || 0,
          })),
        );
      }
    } catch (err) {
      setError("Failed to load analytics data.");
      console.error("Error fetching analytics:", err);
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
        Analytics
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {/* Real-Time Stats */}
      <Typography variant="h6" sx={{ mb: 2 }}>
        Real-Time Overview
      </Typography>
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Active Users Now"
            value={realTime?.active_users_now || 0}
            color="#22c55e"
            icon={PeopleIcon}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Habits Logged Today"
            value={realTime?.habits_logged_today || 0}
            color="#3b82f6"
            icon={AccessTimeIcon}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Carbon Saved Today"
            value={`${realTime?.carbon_saved_today_kg || 0} kg`}
            color="#f59e0b"
            icon={Co2Icon}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Challenges Today"
            value={realTime?.challenges_completed_today || 0}
            color="#8b5cf6"
            icon={EmojiEventsIcon}
          />
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {/* User Growth */}
        <Grid item xs={12} md={6}>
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

        {/* Carbon Impact */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Carbon Impact (Last 30 Days)
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={carbonImpact}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="carbon_saved_kg"
                  fill="#22c55e"
                  name="Carbon Saved (kg)"
                />
              </BarChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
      </Grid>

      {/* Recent Activity */}
      {realTime?.recent_activity && realTime.recent_activity.length > 0 && (
        <>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Recent Activity
          </Typography>
          <TableContainer component={Paper}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ backgroundColor: "#f5f5f5" }}>
                  <TableCell>
                    <strong>User</strong>
                  </TableCell>
                  <TableCell>
                    <strong>City</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Habit Type</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Action</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Carbon Impact</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Verified</strong>
                  </TableCell>
                  <TableCell>
                    <strong>Time</strong>
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {realTime.recent_activity.map((activity) => (
                  <TableRow key={activity.habit_id} hover>
                    <TableCell>{activity.user_name}</TableCell>
                    <TableCell>{activity.city}</TableCell>
                    <TableCell>{activity.habit_type}</TableCell>
                    <TableCell>{activity.habit_action}</TableCell>
                    <TableCell>
                      {activity.carbon_impact
                        ? `${activity.carbon_impact} kg`
                        : "N/A"}
                    </TableCell>
                    <TableCell>
                      {activity.verified ? "Yes" : "No"}
                    </TableCell>
                    <TableCell>
                      {new Date(activity.logged_at).toLocaleTimeString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Container>
  );
};

export default Analytics;
