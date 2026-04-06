// server.js
// main entry point for the EcoFy backend
// sets up Express, registers all route modules, and starts listening
// the backend talks to PostgreSQL for data and Flask (port 5000) for ML predictions

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const aiRoutes = require("./routes/ai");
const { checkMLServiceHealth } = require("./config/mlService");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const habitRoutes = require("./routes/habitRoutes");
const adminRoutes = require("./routes/adminRoutes");
const communityRoutes = require("./routes/communityRoutes");
const pool = require("./config/database");

const app = express();
const PORT = process.env.PORT || 5002;

const adminAuthRoutes = require("./admin/routes/adminAuthRoutes");
const adminAnalyticsRoutes = require("./admin/routes/adminAnalyticsRoutes");
const adminFraudRoutes = require("./admin/routes/adminFraudRoutes");
const adminUserRoutes = require("./admin/routes/adminUserRoutes");
const adminChallengeRoutes = require("./admin/routes/adminChallengeRoutes");

// security headers, CORS, request logging, and body parsing
app.use(helmet());
app.use(cors());
app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static("uploads"));

// mobile app routes
app.use("/api/auth", authRoutes);
app.use("/api/habits", habitRoutes);
app.use("/api/challenges", require("./routes/challengeRoutes"));
app.use("/api/ai", aiRoutes);
app.use("/api/wallet", require("./routes/walletRoutes"));
app.use("/api/community", communityRoutes);

// admin panel routes (separate auth system with role based permissions)
app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/admin/analytics", adminAnalyticsRoutes);
app.use("/api/admin/fraud", adminFraudRoutes);
app.use("/api/admin/users", adminUserRoutes);
app.use("/api/admin/challenges", adminChallengeRoutes);
app.use("/api/admin", adminRoutes);

// root endpoint shows available API routes for quick reference
app.get("/", (req, res) => {
  res.json({
    message: "EcoFy Backend API",
    status: "running",
    version: "1.0.0",
    endpoints: {
      auth: {
        register: "POST /api/auth/register",
        login: "POST /api/auth/login",
        profile: "GET /api/auth/profile",
        updateProfile: "PUT /api/auth/profile",
      },
      habits: {
        log: "POST /api/habits/log",
        getUserHabits: "GET /api/habits/user",
        dailyScore: "GET /api/habits/daily-score",
        weeklySummary: "GET /api/habits/weekly-summary",
      },
      challenges: {
        list: "GET /api/challenges",
        nearby: "GET /api/challenges/nearby",
        stats: "GET /api/challenges/stats/summary",
        completed: "GET /api/challenges/completed",
        join: "POST /api/challenges/:id/join",
        complete: "POST /api/challenges/:id/complete",
      },
    },
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    uptime: process.uptime(),
    timestamp: new Date(),
  });
});

app.get("/api/ml/health", async (req, res) => {
  const health = await checkMLServiceHealth();
  res.json(health);
});

// 404 handler for undefined routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// global error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

app.set("pool", pool);

// quick migration to add suspension columns if they dont exist yet
pool
  .query(
    `
  ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_until TIMESTAMPTZ;
  ALTER TABLE users ADD COLUMN IF NOT EXISTS suspension_reason TEXT;
`,
  )
  .catch((err) => console.log("Migration note:", err.message));

app.listen(PORT, () => {
  console.log(`
        EcoFy's Backend Server is Now Running!!   
Port: ${PORT}                           
Environment: ${process.env.NODE_ENV}        
Database: ${process.env.DB_NAME}           
  `);
});
