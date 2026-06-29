# evaluate_without_carbon.py
# retrains and evaluates the classifier WITHOUT the 3 carbon columns
# this forces the model to predict top emission source from behavior alone
# (transport mode, meal type, distance, energy usage, etc.)
# used for dissertation comparison: with vs without carbon features

import os
import pandas as pd
import numpy as np
import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score
from collections import Counter

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

print("=" * 60)
print("EXPERIMENT: Training WITHOUT carbon features")
print("=" * 60)

# --- Step 1: Reload raw data and re-prepare without carbon columns ---
print("\n1. Loading raw dataset...")
df = pd.read_csv(os.path.join(BASE_DIR, 'data', 'synthetic_user_habits.csv'))
print(f"   {len(df)} records loaded")

categorical_features = [
    'city',
    'lifestyle_type',
    'daily_transport_mode',
    'daily_meals_type'
]

numerical_features = [
    'daily_distance_km',
    'energy_usage_kwh',
    'shopping_frequency'
]

boolean_features = ['is_weekend']
target = 'top_carbon_source'

print("\n2. Features used (NO carbon columns):")
print(f"   Categorical: {categorical_features}")
print(f"   Numerical:   {numerical_features}")
print(f"   Boolean:     {boolean_features}")

# Encode categorical features
df_processed = df.copy()
label_encoders = {}

for feature in categorical_features:
    le = LabelEncoder()
    df_processed[f'{feature}_encoded'] = le.fit_transform(df_processed[feature])
    label_encoders[feature] = le

target_encoder = LabelEncoder()
df_processed['target_encoded'] = target_encoder.fit_transform(df_processed[target])
label_encoders['target'] = target_encoder

encoded_features = [f'{f}_encoded' for f in categorical_features]
all_features = encoded_features + numerical_features + boolean_features

X = df_processed[all_features]
y = df_processed['target_encoded']

print(f"\n   Total features: {len(all_features)} (was 11, now {len(all_features)})")

# Scale numerical features
scaler = StandardScaler()
X[numerical_features] = scaler.fit_transform(X[numerical_features])

# Split 80/20
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

print(f"   Train: {len(X_train)} | Test: {len(X_test)}")

# --- Step 2: Train Random Forest ---
print("\n3. Training Random Forest (same hyperparameters)...")
model = RandomForestClassifier(
    n_estimators=100,
    max_depth=15,
    min_samples_split=5,
    random_state=42,
    n_jobs=-1
)
model.fit(X_train, y_train)

# --- Step 3: Evaluate ---
y_pred = model.predict(X_test)
accuracy = accuracy_score(y_test, y_pred)

class_names = target_encoder.classes_

most_common_label, most_common_count = Counter(y_test).most_common(1)[0]
naive_accuracy = most_common_count / len(y_test)

print("\n" + "=" * 60)
print("RESULTS: Without Carbon Features")
print("=" * 60)
print(f"\nTest set size:      {len(X_test)} samples (20% holdout)")
print(f"Features used:      {len(all_features)} (behavioral only)")
print(f"Overall accuracy:   {accuracy * 100:.2f}%")
print(f"Naive baseline:     {naive_accuracy * 100:.2f}%")
print(f"Improvement:        +{(accuracy - naive_accuracy) * 100:.2f} percentage points")

print("\nClassification Report:")
print(classification_report(y_test, y_pred, target_names=class_names))

cm = confusion_matrix(y_test, y_pred)
print(f"Confusion Matrix:")
print(f"Classes: {list(class_names)}")
print(cm)

print("\nCell breakdown:")
for i, actual in enumerate(class_names):
    for j, predicted in enumerate(class_names):
        status = "CORRECT" if i == j else "wrong  "
        print(f"  {status}  Actual={actual:<10} Predicted={predicted:<10} Count={cm[i][j]}")

# Feature importance
print("\nFeature Importance Ranking:")
feature_importance = pd.DataFrame({
    'feature': all_features,
    'importance': model.feature_importances_
}).sort_values('importance', ascending=False)

for idx, row in feature_importance.iterrows():
    print(f"   {row['feature']:<30} {row['importance']:.4f}")

# --- Comparison summary ---
print("\n" + "=" * 60)
print("COMPARISON: With vs Without Carbon Features")
print("=" * 60)
print(f"  WITH carbon features:    93.63% accuracy (11 features)")
print(f"  WITHOUT carbon features: {accuracy * 100:.2f}% accuracy ({len(all_features)} features)")
print(f"  Difference:              {(0.9363 - accuracy) * 100:.2f} percentage points")
print("=" * 60)