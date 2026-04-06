# evaluate_classifier.py
# retrains and evaluates the random forest carbon source classifier
# prints accuracy, classification report and confusion matrix
# also re-saves the model to fix sklearn version mismatches between machines

import os
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score
from collections import Counter

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Load test data
print("Loading data...")
X_train = pd.read_csv(os.path.join(BASE_DIR, 'data', 'X_train.csv'))
X_test  = pd.read_csv(os.path.join(BASE_DIR, 'data', 'X_test.csv'))
y_train = pd.read_csv(os.path.join(BASE_DIR, 'data', 'y_train.csv')).values.ravel()
y_test  = pd.read_csv(os.path.join(BASE_DIR, 'data', 'y_test.csv')).values.ravel()

print(f"  Train: {len(X_train)} samples | Test: {len(X_test)} samples")

# Load label encoder just for class names
label_encoders = joblib.load(os.path.join(BASE_DIR, 'models', 'label_encoders.pkl'))
class_names = label_encoders['target'].classes_

# Retrain with current sklearn version
print("\nRetraining Random Forest (fixes version mismatch)...")
model = RandomForestClassifier(
    n_estimators=100,
    max_depth=15,
    min_samples_split=5,
    random_state=42,
    n_jobs=-1
)
model.fit(X_train, y_train)
print("  Done.")

# Save retrained model so Flask app also works
joblib.dump(model, os.path.join(BASE_DIR, 'models', 'carbon_source_classifier.pkl'))
print("  Model re-saved (compatible with current sklearn).")

# Predict
y_pred = model.predict(X_test)

# Overall accuracy
accuracy = accuracy_score(y_test, y_pred)

# naive baseline: always predict the most common class, our model should beat this
most_common_label, most_common_count = Counter(y_test).most_common(1)[0]
naive_accuracy = most_common_count / len(y_test)

print(f"Test set size:      {len(X_test)} samples (20% holdout)")
print(f"Overall accuracy:   {accuracy * 100:.2f}%")
print(f"Naive baseline:     {naive_accuracy * 100:.2f}%  (always predict '{most_common_label}')")
print(f"Improvement:        +{(accuracy - naive_accuracy) * 100:.2f} percentage points")

print(classification_report(y_test, y_pred, target_names=class_names))

cm = confusion_matrix(y_test, y_pred)
print(f"Classes (column/row order): {list(class_names)}")
print(cm)
print()
print("Cell breakdown:")
for i, actual in enumerate(class_names):
    for j, predicted in enumerate(class_names):
        status = "CORRECT" if i == j else "wrong  "
        print(f"  {status}  Actual={actual:<10} Predicted={predicted:<10} Count={cm[i][j]}")
