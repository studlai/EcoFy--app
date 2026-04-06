# train_year_predictor.py
# trains 12 ridge regression models (one per future month) for the yearly forecast
# uses a sliding window approach on the 2 user 1 year synthetic dataset
# each window is 30 days of features, targets are the monthly co2 totals
# wraps around cyclically since seasonal patterns repeat yearly
# ridge regression (alpha=10) is used to prevent overfitting on small dataset

import numpy as np
import pandas as pd
import pickle
import os
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler

#  Paths 
BASE_DIR = os.path.dirname(os.path.dirname(__file__))
DATA_PATH = os.path.join(BASE_DIR, "data", "year_training_data.csv")
MODEL_PATH = os.path.join(BASE_DIR, "models", "year_predictor.pkl")

#  Load 
print("Loading dataset...")
df = pd.read_csv(DATA_PATH, parse_dates=["date"])
df = df.sort_values(["user_id", "date"]).reset_index(drop=True)
print(f"   {len(df)} rows, {df['user_id'].nunique()} users")

WINDOW_DAYS = 30
MONTHS_AHEAD = 12


def extract_features(window):
    """computes mean, std, trend slope and weekend/weekday ratio from a 30 day window
    these features capture both the level and direction of carbon emissions"""
    features = {}

    for col in ["transport_co2", "food_co2", "energy_co2", "total_co2"]:
        features[f"{col}_mean"] = window[col].mean()
        features[f"{col}_std"] = window[col].std() if len(window) > 1 else 0.0

    # slope of a linear fit tells us if emissions are trending up or down
    x = np.arange(len(window))
    if len(window) > 1:
        slope = np.polyfit(x, window["total_co2"].values, 1)[0]
    else:
        slope = 0
    features["total_co2_trend"] = slope

    # Weekend vs weekday
    if "is_weekend" in window.columns:
        is_wknd = window["is_weekend"]
    else:
        is_wknd = window["day_of_week"].isin([4, 5]).astype(int)

    weekend_data = window[is_wknd == 1]["total_co2"]
    weekday_data = window[is_wknd == 0]["total_co2"]
    weekend_mean = weekend_data.mean() if len(weekend_data) > 0 else window["total_co2"].mean()
    weekday_mean = weekday_data.mean() if len(weekday_data) > 0 else window["total_co2"].mean()
    features["weekend_weekday_ratio"] = weekend_mean / max(weekday_mean, 0.01)

    # Which month the window ends in
    features["window_end_month"] = int(window["month"].iloc[-1])

    return features


#  Build training samples 
print("Building training samples...")

X_all = []
Y_all = {m: [] for m in range(1, MONTHS_AHEAD + 1)}
sample_count = 0

for user_id in df["user_id"].unique():
    user_df = df[df["user_id"] == user_id].reset_index(drop=True)

    # Pre-compute monthly totals
    user_df["year_month"] = user_df["date"].dt.to_period("M")
    monthly_totals = user_df.groupby("year_month")["total_co2"].sum()
    month_list = list(monthly_totals.index)
    month_values = list(monthly_totals.values)

    num_months = len(month_list)
    if num_months < 3:
        print(f"   User {user_id}: only {num_months} months, skipping")
        continue

    # Slide window every 7 days
    for start_idx in range(0, len(user_df) - WINDOW_DAYS, 7):
        window = user_df.iloc[start_idx: start_idx + WINDOW_DAYS]

        if len(window) < 20:
            continue

        features = extract_features(window)

        # Find which month the window ends in
        window_end_period = window["year_month"].iloc[-1]
        if window_end_period not in month_list:
            continue
        end_month_idx = month_list.index(window_end_period)

        # for each month 1 to 12, get the target total (wraps around for seasonality)
        targets = {}
        for m_offset in range(1, MONTHS_AHEAD + 1):
            target_idx = (end_month_idx + m_offset) % num_months
            targets[m_offset] = month_values[target_idx]

        X_all.append(features)
        for m in range(1, MONTHS_AHEAD + 1):
            Y_all[m].append(targets[m])
        sample_count += 1

print(f"   Created {sample_count} training samples")

if sample_count == 0:
    print("   ERROR: No samples were created. Check your dataset.")
    exit(1)

X_df = pd.DataFrame(X_all)
print(f"   Features ({len(X_df.columns)}): {list(X_df.columns)}")

#  Train 
print(f"\nTraining {MONTHS_AHEAD} Ridge Regression models...")

scaler = StandardScaler()
X_scaled = scaler.fit_transform(X_df)

models = {}
for month_offset in range(1, MONTHS_AHEAD + 1):
    y = np.array(Y_all[month_offset])

    model = Ridge(alpha=10.0)
    model.fit(X_scaled, y)

    y_pred = model.predict(X_scaled)
    rmse = np.sqrt(np.mean((y - y_pred) ** 2))
    mean_y = np.mean(y)
    print(f"   Month +{month_offset:2d}: RMSE = {rmse:.1f} kg  (avg target = {mean_y:.1f} kg)")

    models[month_offset] = model

#  Save 
os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)

package = {
    "models": models,
    "scaler": scaler,
    "feature_names": list(X_df.columns),
    "window_days": WINDOW_DAYS,
    "months_ahead": MONTHS_AHEAD,
}

with open(MODEL_PATH, "wb") as f:
    pickle.dump(package, f)

print(f"\n Saved year_predictor.pkl to {MODEL_PATH}")
print(f"   Contains: {MONTHS_AHEAD} models + scaler + {len(package['feature_names'])} features")