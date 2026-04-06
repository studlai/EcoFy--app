# train_models.py
# trains the 3 main ml models for the app:
#   1. random forest classifier: predicts top carbon source (transport/food/energy)
#   2. gradient boosting classifier: same task but different algorithm for comparison
#   3. linear regression: predicts next 7 days carbon trend from past 14 days
# run this after prepare_training_data.py has created the train/test splits
#
# AI-assisted (Claude): helped structure the training pipeline and choose hyperparameters
# Prompt: "I have user habit CSV data with categorical + numerical features. How should I set up
#          a Random Forest classifier for predicting top carbon source, and what depth/estimators work well?"
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LinearRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
import joblib
import json
import os
from datetime import datetime

print("ecofy ml - model training")

# Create models directory if it doesn't exist
os.makedirs('models', exist_ok=True)


# load prepared data
print("\nloading training data...")

X_train = pd.read_csv(os.path.join('data', 'X_train.csv'))
X_test = pd.read_csv(os.path.join('data', 'X_test.csv'))
y_train = pd.read_csv(os.path.join('data', 'y_train.csv')).values.ravel()
y_test = pd.read_csv(os.path.join('data', 'y_test.csv')).values.ravel()

print(f"    Training samples: {len(X_train)}")
print(f"    Test samples: {len(X_test)}")
print(f"    Features: {X_train.shape[1]}")

# Load encoders
label_encoders = joblib.load(os.path.join('models', 'label_encoders.pkl'))
target_classes = label_encoders['target'].classes_

print(f"   Target classes: {target_classes}")

# model 1: random forest classifier
# predicts which category (transport/food/energy) is the users biggest emission source
# 100 trees with max depth 15 to avoid overfitting
print("\ntraining carbon source classifier...")

print("initializing random forest (100 trees, depth 15)...")

rf_model = RandomForestClassifier(
    n_estimators=100,
    max_depth=15,
    min_samples_split=5,
    random_state=42,
    n_jobs=-1  # Use all CPU cores
)

print("training...")
rf_model.fit(X_train, y_train)
print("    Training complete!")

# Evaluate on training set
train_predictions = rf_model.predict(X_train)
train_accuracy = accuracy_score(y_train, train_predictions)
print(f"\n   Training Accuracy: {train_accuracy * 100:.2f}%")

# Evaluate on test set
test_predictions = rf_model.predict(X_test)
test_accuracy = accuracy_score(y_test, test_predictions)
print(f"   Test Accuracy: {test_accuracy * 100:.2f}%")

if test_accuracy >= 0.75:
    print("    TARGET ACHIEVED: >75% accuracy!")
else:
    print(f"    Below target (need 75%, got {test_accuracy * 100:.2f}%)")

# classification report
print("\n   classification report:")
report = classification_report(y_test, test_predictions, target_names=target_classes)
for line in report.split('\n'):
    if line.strip():
        print("   " + line)

# Feature importance
print("\n   Top 5 Most Important Features:")
feature_importance = pd.DataFrame({
    'feature': X_train.columns,
    'importance': rf_model.feature_importances_
}).sort_values('importance', ascending=False)

for idx, row in feature_importance.head(5).iterrows():
    print(f"   {idx + 1}. {row['feature']}: {row['importance']:.4f}")

# Save model
model_path = os.path.join('models', 'carbon_source_classifier.pkl')
joblib.dump(rf_model, model_path)
print(f"\n   ✓ Model saved to: {model_path}")

# model 2: gradient boosting classifier
# same classification task but uses boosting instead of bagging
# kept as a comparison, not used in production currently
print("\ntraining gradient boosting classifier...")

try:
    from sklearn.ensemble import GradientBoostingClassifier
    
    print("initializing gradient boosting...")
    gb_model = GradientBoostingClassifier(
        n_estimators=100,
        max_depth=5,
        learning_rate=0.1,
        random_state=42
    )
    
    print("training...")
    gb_model.fit(X_train, y_train)
    print("   ✓ Training complete!")
    
    # Evaluate
    gb_test_predictions = gb_model.predict(X_test)
    gb_test_accuracy = accuracy_score(y_test, gb_test_predictions)
    print(f"\n   Test Accuracy: {gb_test_accuracy * 100:.2f}%")
    
    # Save model
    gb_model_path = os.path.join('models', 'gradient_boosting_classifier.pkl')
    joblib.dump(gb_model, gb_model_path)
    print(f"   ✓ Model saved to: {gb_model_path}")
    
except ImportError:
    print("   ℹ Gradient Boosting not available (optional)")
    gb_test_accuracy = None

# model 3: linear regression for 7 day carbon trend prediction
# takes 14 days of data and fits a line to predict the next 7 days
print("\ntraining trend predictor...")

print("loading full dataset for trend analysis...")
df_full = pd.read_csv(os.path.join('data', 'synthetic_user_habits.csv'))

# prep time series features
print("preparing features...")

# For each user, get their daily carbon trend
user_trends = []

# for each user, use their first 14 days as features and days 15 to 21 as the target
for user_id in df_full['user_id'].unique()[:100]:
    user_data = df_full[df_full['user_id'] == user_id].sort_values('date')

    if len(user_data) >= 14:
        # sliding window: 14 days input, 7 days target
        daily_carbon = user_data['total_daily_carbon'].values[:21]
        
        if len(daily_carbon) == 21:
            # Features: day 1-14
            X_trend = np.arange(14).reshape(-1, 1)
            y_trend = daily_carbon[:14]
            
            # Target: day 15-21 average
            y_target = daily_carbon[14:21].mean()
            
            user_trends.append({
                'X': X_trend,
                'y': y_trend,
                'target': y_target,
                'user_id': user_id
            })

print(f"    Prepared {len(user_trends)} user trends")

# train linear regression
print("\ntraining linear regression...")
lr_model = LinearRegression()

# Use first user's data as example
if user_trends:
    sample_trend = user_trends[0]
    lr_model.fit(sample_trend['X'], sample_trend['y'])
    print("    Training complete!")
    
    # Test prediction
    future_days = np.arange(14, 21).reshape(-1, 1)
    predictions = lr_model.predict(future_days)
    
    print(f"\n   Sample Prediction:")
    print(f"   - Historical average: {sample_trend['y'].mean():.2f} kg CO2/day")
    print(f"   - Predicted average: {predictions.mean():.2f} kg CO2/day")
    print(f"   - Actual average: {sample_trend['target']:.2f} kg CO2/day")
    
    trend_direction = "increasing" if predictions[-1] > predictions[0] else "decreasing"
    print(f"   - Trend: {trend_direction}")
    
    # Save model
    lr_model_path = os.path.join('models', 'trend_predictor.pkl')
    joblib.dump(lr_model, lr_model_path)
    print(f"\n   ✓ Model saved to: {lr_model_path}")

# save a json summary so we can check model performance without retraining
print("\nsaving summary...")

training_summary = {
    'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
    'models_trained': 3,
    'models': {
        'carbon_source_classifier': {
            'type': 'RandomForestClassifier',
            'train_accuracy': float(train_accuracy),
            'test_accuracy': float(test_accuracy),
            'target_achieved': bool(test_accuracy >= 0.75),
            'target_classes': target_classes.tolist(),
            'n_features': X_train.shape[1],
            'file': 'carbon_source_classifier.pkl'
        },
        'gradient_boosting_classifier': {
            'type': 'GradientBoostingClassifier',
            'test_accuracy': float(gb_test_accuracy) if gb_test_accuracy else None,
            'file': 'gradient_boosting_classifier.pkl'
        },
        'trend_predictor': {
            'type': 'LinearRegression',
            'purpose': 'Predict next 7 days carbon trend',
            'file': 'trend_predictor.pkl'
        }
    },
    'dataset': {
        'train_samples': len(X_train),
        'test_samples': len(X_test),
        'features': X_train.shape[1]
    }
}

summary_path = os.path.join('models', 'training_summary.json')
with open(summary_path, 'w') as f:
    json.dump(training_summary, f, indent=2)

print(f"    Summary saved to: {summary_path}")

# done
print("\ntraining complete!")

print("\n Models trained and saved:")
print(f"   1. Carbon Source Classifier: {test_accuracy * 100:.2f}% accuracy")
if gb_test_accuracy:
    print(f"   2. Gradient Boosting Classifier: {gb_test_accuracy * 100:.2f}% accuracy")
print(f"   3. Trend Predictor: Linear Regression")

print("")