// ML Service Configuration
// Handles connection to Flask ML API

const axios = require("axios");

// ML Service Configuration
const ML_SERVICE_CONFIG = {
  baseURL: process.env.ML_SERVICE_URL || "http://localhost:5000",
  timeout: 30000, // 30 seconds (ML predictions can take time)
  headers: {
    "Content-Type": "application/json",
  },
};

// Create axios instance for ML service
const mlServiceClient = axios.create(ML_SERVICE_CONFIG);

// Add request interceptor (for logging)
mlServiceClient.interceptors.request.use(
  (config) => {
    console.log(`[ML Service] ${config.method.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error("[ML Service] Request Error:", error.message);
    return Promise.reject(error);
  },
);

// Add response interceptor (for error handling)
mlServiceClient.interceptors.response.use(
  (response) => {
    console.log(
      `[ML Service] Response received in ${response.config.responseTime}ms`,
    );
    return response;
  },
  (error) => {
    if (error.response) {
      // ML service returned an error
      console.error("[ML Service] Error Response:", {
        status: error.response.status,
        data: error.response.data,
      });
    } else if (error.request) {
      // No response received (ML service might be down)
      console.error("[ML Service] No response - is Flask running?");
    } else {
      console.error("[ML Service] Request setup error:", error.message);
    }
    return Promise.reject(error);
  },
);

// Health check function
async function checkMLServiceHealth() {
  try {
    const startTime = Date.now();
    const response = await mlServiceClient.get("/health");
    const responseTime = Date.now() - startTime;

    return {
      available: true,
      status: response.data.status,
      models_loaded: response.data.models_loaded,
      response_time_ms: responseTime,
      timestamp: response.data.timestamp,
    };
  } catch (error) {
    return {
      available: false,
      error: error.message,
      timestamp: new Date().toISOString(),
    };
  }
}

// Helper function to log ML requests to database
async function logMLRequest(
  pool,
  userId,
  endpoint,
  requestData,
  responseData,
  success,
  errorMessage = null,
  responseTime = null,
) {
  try {
    await pool.query(
      `INSERT INTO ml_service_logs 
            (user_id, endpoint, request_data, response_data, success, error_message, response_time_ms)
            VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userId,
        endpoint,
        JSON.stringify(requestData),
        JSON.stringify(responseData),
        success,
        errorMessage,
        responseTime,
      ],
    );
  } catch (error) {
    console.error("[ML Service] Failed to log request:", error.message);
  }
}

module.exports = {
  mlServiceClient,
  checkMLServiceHealth,
  logMLRequest,
  ML_SERVICE_CONFIG,
};
