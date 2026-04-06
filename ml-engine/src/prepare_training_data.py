# prepare_training_data.py
# takes the raw synthetic csv and gets it ready for sklearn
# encodes categories (city, transport mode, meal type) into numbers
# scales numerical features so they are all on the same range
# splits 80/20 for train/test and saves everything to disk

import pandas as pd
import numpy as np
import os
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
import joblib
import json

def prepare_data():
    """
    Prepare dataset for machine learning training
    
    Steps:
    1. Load raw data
    2. Encode categorical variables
    3. Scale numerical features
    4. Split into train/test sets
    5. Save processed data and encoders
    """
    
    print("=" * 60)
    print("PREPARING DATA FOR ML TRAINING")
    print("=" * 60)
    
    # Load dataset - use os.path.join for Windows compatibility
    data_path = os.path.join('data', 'synthetic_user_habits.csv')
    print(f"\n1. Loading dataset from: {data_path}")
    
    # Check if file exists
    if not os.path.exists(data_path):
        print(f"\nERROR: File not found!")
        print(f"Please run the data generator first:")
        print(f"  python src\\generate_synthetic_data.py")
        return
    
    df = pd.read_csv(data_path)
    print(f"   Loaded {len(df)} records")
    
    # these are the columns from the csv grouped by type
    # categorical ones get label encoded, numerical ones get scaled
    categorical_features = [
        'city',
        'lifestyle_type',
        'daily_transport_mode',
        'daily_meals_type'
    ]
    
    numerical_features = [
        'daily_distance_km',
        'energy_usage_kwh',
        'shopping_frequency',
        'transport_carbon',
        'food_carbon',
        'energy_carbon'
    ]
    
    boolean_features = [
        'is_weekend'
    ]
    
    target = 'top_carbon_source'
    
    # Create a copy for processing
    df_processed = df.copy()
    
    # 2. Encode categorical features
    print("\n2. Encoding categorical features...")
    label_encoders = {}
    
    for feature in categorical_features:
        le = LabelEncoder()
        df_processed[f'{feature}_encoded'] = le.fit_transform(df_processed[feature])
        label_encoders[feature] = le
        print(f"   - {feature}: {len(le.classes_)} classes")
    
    # 3. Encode target variable
    print("\n3. Encoding target variable...")
    target_encoder = LabelEncoder()
    df_processed['target_encoded'] = target_encoder.fit_transform(df_processed[target])
    label_encoders['target'] = target_encoder
    print(f"   Target classes: {target_encoder.classes_}")
    
    # 4. Prepare feature matrix X and target vector y
    print("\n4. Preparing feature matrix...")
    
    encoded_features = [f'{f}_encoded' for f in categorical_features]
    all_features = encoded_features + numerical_features + boolean_features
    
    X = df_processed[all_features]
    y = df_processed['target_encoded']
    
    print(f"   Feature matrix shape: {X.shape}")
    print(f"   Features: {all_features}")
    
    # 5. Scale numerical features
    print("\n5. Scaling numerical features...")
    scaler = StandardScaler()
    X[numerical_features] = scaler.fit_transform(X[numerical_features])
    print(f"   Scaled {len(numerical_features)} numerical features")
    
    # 6. Split data
    print("\n6. Splitting data...")
    # stratify=y makes sure each class has the same proportion in train and test
    X_train, X_test, y_train, y_test = train_test_split(
        X, y,
        test_size=0.2,
        random_state=42,
        stratify=y
    )
    
    print(f"   Training set: {X_train.shape[0]} samples")
    print(f"   Test set: {X_test.shape[0]} samples")
    
    # Display class distribution
    print("\n7. Class distribution:")
    print("   Training set:")
    train_dist = pd.Series(y_train).value_counts(normalize=True) * 100
    for idx, pct in train_dist.items():
        class_name = target_encoder.classes_[idx]
        print(f"      {class_name}: {pct:.2f}%")
    
    print("\n   Test set:")
    test_dist = pd.Series(y_test).value_counts(normalize=True) * 100
    for idx, pct in test_dist.items():
        class_name = target_encoder.classes_[idx]
        print(f"      {class_name}: {pct:.2f}%")
    
    # 8. Save processed data
    print("\n8. Saving processed data...")
    
    # Create data directory if it doesn't exist
    if not os.path.exists('data'):
        os.makedirs('data')
    
    # Create models directory if it doesn't exist
    if not os.path.exists('models'):
        os.makedirs('models')
    
    # Save train/test sets
    X_train.to_csv(os.path.join('data', 'X_train.csv'), index=False)
    X_test.to_csv(os.path.join('data', 'X_test.csv'), index=False)
    pd.DataFrame(y_train).to_csv(os.path.join('data', 'y_train.csv'), index=False)
    pd.DataFrame(y_test).to_csv(os.path.join('data', 'y_test.csv'), index=False)
    
    # Save encoders and scaler
    joblib.dump(label_encoders, os.path.join('models', 'label_encoders.pkl'))
    joblib.dump(scaler, os.path.join('models', 'scaler.pkl'))
    
    # Save feature names
    feature_info = {
        'all_features': all_features,
        'categorical_features': categorical_features,
        'numerical_features': numerical_features,
        'boolean_features': boolean_features,
        'encoded_features': encoded_features,
        'target_classes': target_encoder.classes_.tolist()
    }
    
    with open(os.path.join('data', 'feature_info.json'), 'w') as f:
        json.dump(feature_info, f, indent=2)
    
    print("   - X_train.csv")
    print("   - X_test.csv")
    print("   - y_train.csv")
    print("   - y_test.csv")
    print("   - label_encoders.pkl")
    print("   - scaler.pkl")
    print("   - feature_info.json")
    
    print("\n" + "=" * 60)
    print("DATA PREPARATION COMPLETE")
    print("=" * 60)
    print(f"\nReady for model training!")
    print(f"Training samples: {X_train.shape[0]}")
    print(f"Test samples: {X_test.shape[0]}")
    print(f"Features: {len(all_features)}")
    print(f"Classes: {len(target_encoder.classes_)}")
    
    return X_train, X_test, y_train, y_test, label_encoders, scaler

if __name__ == "__main__":
    prepare_data()