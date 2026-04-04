
-- Table 1: ML Service Request Logs
-- Tracks all calls to the ML service for debugging and monitoring
CREATE TABLE IF NOT EXISTS ml_service_logs (
    log_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(user_id) ON DELETE CASCADE,
    endpoint VARCHAR(255) NOT NULL,
    request_data JSONB,
    response_data JSONB,
    success BOOLEAN DEFAULT false,
    error_message TEXT,
    response_time_ms INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table 2: Carbon Predictions (7-day forecast)
-- Stores predicted carbon footprint for next 7 days
CREATE TABLE IF NOT EXISTS carbon_predictions (
    prediction_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(user_id) ON DELETE CASCADE,
    prediction_date DATE NOT NULL,
    predicted_carbon_kg DECIMAL(10, 2) NOT NULL,
    trend_direction VARCHAR(20), -- 'increasing', 'decreasing', 'stable'
    confidence_score DECIMAL(5, 2), -- 0-100
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, prediction_date)
);

-- Table 3: Carbon Source Predictions
-- Stores ML predictions of user's top carbon source
CREATE TABLE IF NOT EXISTS carbon_source_predictions (
    prediction_id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(user_id) ON DELETE CASCADE,
    prediction_date DATE NOT NULL DEFAULT CURRENT_DATE,
    predicted_source VARCHAR(50), -- 'transport', 'food', 'energy'
    confidence DECIMAL(5, 2), -- 0-100
    transport_prob DECIMAL(5, 2),
    food_prob DECIMAL(5, 2),
    energy_prob DECIMAL(5, 2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, prediction_date)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_ml_logs_user ON ml_service_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ml_logs_endpoint ON ml_service_logs(endpoint);
CREATE INDEX IF NOT EXISTS idx_carbon_pred_user ON carbon_predictions(user_id);
CREATE INDEX IF NOT EXISTS idx_carbon_pred_date ON carbon_predictions(prediction_date);
CREATE INDEX IF NOT EXISTS idx_carbon_source_user ON carbon_source_predictions(user_id);

-- Success message
SELECT 'ML Service tables created successfully!' AS status;