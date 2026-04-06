# fraud_detection_model.py
# detects suspicious user activity using isolation forest (unsupervised anomaly detection)
# extracts 8 features from user behavior like logging speed, gps jumps, duplicate photos
# trained on synthetic data with 5% contamination rate (expected fraud proportion)
#
# AI-assisted (Claude): helped set up the Isolation Forest pipeline and feature extraction logic
# Prompt: "I want to detect fraudulent user activity (rapid logging, impossible travel, duplicate photos).
#          What features should I extract and how do I configure Isolation Forest contamination for ~5% fraud rate?"
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import joblib
import os
from datetime import datetime, timedelta

class FraudDetectionModel:
    """fraud detection using isolation forest
    isolation forest works by randomly partitioning data, anomalies get isolated
    in fewer splits because they look different from normal users"""

    def __init__(self):
        self.model = None
        self.scaler = StandardScaler()
        # these are the 8 features we extract from each users activity
        self.feature_names = [
            'habits_per_hour',
            'challenges_per_day',
            'distance_variance',
            'avg_gps_accuracy',
            'duplicate_photo_ratio',
            'time_between_activities',
            'carbon_impact_variance',
            'verification_failure_rate'
        ]
    
    def extract_features(self, user_activity):
        """turns raw user activity data into the 8 numeric features the model expects
        each feature has a threshold that makes it suspicious (comments below)"""
        features = []
        
        # habits per hour (suspicious if > 5)
        habits_count = len(user_activity.get('recent_habits', []))
        time_span_hours = user_activity.get('time_span_hours', 24)
        habits_per_hour = habits_count / max(time_span_hours, 1)
        features.append(habits_per_hour)
        
        # challenges per day (suspicious if > 10)
        challenges_count = user_activity.get('challenges_completed', 0)
        challenges_per_day = challenges_count / max(user_activity.get('days_active', 1), 1)
        features.append(challenges_per_day)
        
        # distance variance (suspicious if locations jump wildly)
        locations = user_activity.get('gps_locations', [])
        distances = self._calculate_distances(locations)
        distance_variance = np.var(distances) if len(distances) > 1 else 0
        features.append(distance_variance)
        
        # gps accuracy (suspicious if always perfect or always bad)
        gps_accuracies = user_activity.get('gps_accuracies', [50])  # Default 50m
        avg_gps_accuracy = np.mean(gps_accuracies)
        features.append(avg_gps_accuracy)
        
        # duplicate photo ratio
        total_photos = user_activity.get('total_photos', 1)
        unique_photos = user_activity.get('unique_photos', 1)
        duplicate_ratio = 1 - (unique_photos / max(total_photos, 1))
        features.append(duplicate_ratio)
        
        # avg time between activities (suspicious if too fast)
        activity_timestamps = user_activity.get('activity_timestamps', [])
        avg_time_between = self._calculate_avg_time_between(activity_timestamps)
        features.append(avg_time_between)
        
        # carbon impact variance
        carbon_impacts = user_activity.get('carbon_impacts', [0])
        carbon_variance = np.var(carbon_impacts) if len(carbon_impacts) > 1 else 0
        features.append(carbon_variance)
        
        # verification failure rate
        total_verifications = user_activity.get('total_verifications', 1)
        failed_verifications = user_activity.get('failed_verifications', 0)
        failure_rate = failed_verifications / max(total_verifications, 1)
        features.append(failure_rate)
        
        return np.array(features).reshape(1, -1)
    
    def _calculate_distances(self, locations):
        """distances between consecutive gps points"""
        distances = []
        for i in range(1, len(locations)):
            dist = self._haversine_distance(
                locations[i-1]['lat'], locations[i-1]['lng'],
                locations[i]['lat'], locations[i]['lng']
            )
            distances.append(dist)
        return distances
    
    def _haversine_distance(self, lat1, lon1, lat2, lon2):
        """calculates distance between two gps coordinates using the haversine formula
        we use this to detect impossible travel (eg dubai to london in 5 minutes)"""
        R = 6371  # earth radius in km
        
        lat1, lon1, lat2, lon2 = map(np.radians, [lat1, lon1, lat2, lon2])
        dlat = lat2 - lat1
        dlon = lon2 - lon1
        
        a = np.sin(dlat/2)**2 + np.cos(lat1) * np.cos(lat2) * np.sin(dlon/2)**2
        c = 2 * np.arcsin(np.sqrt(a))
        
        return R * c
    
    def _calculate_avg_time_between(self, timestamps):
        """avg minutes between activities"""
        if len(timestamps) < 2:
            return 60  # Default 60 minutes
        
        time_diffs = []
        for i in range(1, len(timestamps)):
            # Assuming timestamps are ISO format strings
            try:
                t1 = datetime.fromisoformat(timestamps[i-1].replace('Z', '+00:00'))
                t2 = datetime.fromisoformat(timestamps[i].replace('Z', '+00:00'))
                diff_minutes = abs((t2 - t1).total_seconds() / 60)
                time_diffs.append(diff_minutes)
            except:
                # If timestamp parsing fails, skip
                pass
        
        return np.mean(time_diffs) if time_diffs else 60
    
    def train(self, user_activities_list):
        """trains the isolation forest on a mix of normal + fraudulent user data
        contamination=0.05 means we expect about 5% of users to be suspicious"""
        # Extract features for all users
        features_list = []
        for activity in user_activities_list:
            features = self.extract_features(activity)
            features_list.append(features[0])
        
        X = np.array(features_list)
        
        # Scale features
        X_scaled = self.scaler.fit_transform(X)
        
        # Train Isolation Forest
        # contamination = expected proportion of outliers (5% = 0.05)
        self.model = IsolationForest(
            contamination=0.05,
            random_state=42,
            n_estimators=100,
            max_samples='auto'
        )
        
        self.model.fit(X_scaled)
        
        print(f"  Fraud detection model trained on {len(X)} user activities")
    
    def predict(self, user_activity):
        """runs the model on one users activity and returns fraud verdict
        isolation forest returns -1 for anomaly, 1 for normal"""
        if self.model is None:
            raise ValueError("Model not trained yet!")
        
        # Extract features
        features = self.extract_features(user_activity)
        features_scaled = self.scaler.transform(features)
        
        # Predict (-1 = anomaly/fraud, 1 = normal)
        prediction = self.model.predict(features_scaled)[0]
        
        # Get anomaly score (lower = more anomalous)
        fraud_score = self.model.score_samples(features_scaled)[0]
        
        # Convert to confidence (0 to 1)
        # Normalize fraud_score (typically ranges from -0.5 to 0)
        confidence = min(1.0, max(0.0, abs(fraud_score)))
        
        # Identify specific fraud reasons
        reasons = self._identify_fraud_reasons(features[0], user_activity)
        
        # convert numpy types to python native for json serialization
        result = {
            'is_suspicious': bool(prediction == -1),  # Convert numpy.bool_ to Python bool
            'fraud_score': float(fraud_score),
            'confidence': float(confidence),
            'reasons': reasons,  # Already a list of strings
            'features': {
                name: float(value) 
                for name, value in zip(self.feature_names, features[0])
            }
        }
        
        return result
    
    def _identify_fraud_reasons(self, features, user_activity):
        """checks each feature against hardcoded thresholds to give human readable reasons
        the model says its fraud but this tells us why"""
        reasons = []
        
        # Check each feature against thresholds
        if features[0] > 5:  # habits_per_hour
            reasons.append(f"Unusually high activity rate: {features[0]:.1f} habits/hour")
        
        if features[1] > 10:  # challenges_per_day
            reasons.append(f"Too many challenges: {features[1]:.1f} per day")
        
        if features[2] > 1000:  # distance_variance
            reasons.append("Impossible travel pattern detected")
        
        if features[4] > 0.5:  # duplicate_photo_ratio
            reasons.append(f"High duplicate photo usage: {features[4]*100:.0f}%")
        
        if features[5] < 5:  # time_between_activities (minutes)
            reasons.append(f"Activities too frequent: {features[5]:.1f} min apart")
        
        if features[7] > 0.3:  # verification_failure_rate
            reasons.append(f"High verification failure rate: {features[7]*100:.0f}%")
        
        # check for multiple accounts
        if user_activity.get('device_id_matches', 0) > 1:
            reasons.append("Multiple accounts from same device detected")
        
        return reasons
    
    def save_model(self, filepath='models/fraud_detector.pkl'):
        """save model to disk"""
        os.makedirs(os.path.dirname(filepath), exist_ok=True)
        
        model_data = {
            'model': self.model,
            'scaler': self.scaler,
            'feature_names': self.feature_names
        }
        
        joblib.dump(model_data, filepath)
        print(f"  Model saved to {filepath}")
    
    def load_model(self, filepath='models/fraud_detector.pkl'):
        """load model from disk"""
        if not os.path.exists(filepath):
            raise FileNotFoundError(f"Model file not found: {filepath}")
        
        model_data = joblib.load(filepath)
        self.model = model_data['model']
        self.scaler = model_data['scaler']
        self.feature_names = model_data['feature_names']
        
        print(f"  Model loaded from {filepath}")


# synthetic training data generation
# 100 normal users with realistic behavior + 5 fraudulent users with extreme values
def generate_training_data():
    """creates fake user activity data for training the isolation forest"""
    np.random.seed(42)
    
    user_activities = []
    
    # normal users: reasonable habits, decent gps accuracy, low duplicate photos
    for i in range(100):
        activity = {
            'user_id': i,
            'recent_habits': list(range(np.random.randint(1, 8))),  # 1-7 habits
            'time_span_hours': 24,
            'challenges_completed': np.random.randint(0, 5),
            'days_active': np.random.randint(1, 7),
            'gps_locations': [
                {'lat': 25.2 + np.random.randn()*0.01, 'lng': 55.3 + np.random.randn()*0.01}
                for _ in range(5)
            ],
            'gps_accuracies': np.random.uniform(10, 100, 5).tolist(),
            'total_photos': np.random.randint(1, 10),
            'unique_photos': np.random.randint(1, 10),
            'activity_timestamps': [
                (datetime.now() - timedelta(hours=h)).isoformat()
                for h in range(24, 0, -4)
            ],
            'carbon_impacts': np.random.uniform(-10, 10, 5).tolist(),
            'total_verifications': np.random.randint(5, 20),
            'failed_verifications': np.random.randint(0, 3),
            'device_id_matches': 1
        }
        user_activities.append(activity)
    
    # fraudulent users: rapid logging, wild gps jumps, lots of duplicate photos
    for i in range(100, 105):
        activity = {
            'user_id': i,
            'recent_habits': list(range(20)),  # Too many habits
            'time_span_hours': 2,  # In very short time
            'challenges_completed': 15,  # Too many challenges
            'days_active': 1,
            'gps_locations': [
                {'lat': 25.2 + np.random.randn()*10, 'lng': 55.3 + np.random.randn()*10}  # Wild jumps
                for _ in range(5)
            ],
            'gps_accuracies': [5] * 5,  # Suspiciously perfect accuracy
            'total_photos': 10,
            'unique_photos': 2,  # Lots of duplicates
            'activity_timestamps': [
                (datetime.now() - timedelta(minutes=m)).isoformat()
                for m in range(60, 0, -2)  # Every 2 minutes
            ],
            'carbon_impacts': [-5] * 10,  # Always same impact
            'total_verifications': 20,
            'failed_verifications': 12,  # High failure rate
            'device_id_matches': 3  # Multiple accounts
        }
        user_activities.append(activity)
    
    return user_activities


if __name__ == '__main__':
    print(" Training Fraud Detection Model...")
    
    # Generate training data
    training_data = generate_training_data()
    print(f"  Generated {len(training_data)} user activities for training")
    
    # Create and train model
    fraud_detector = FraudDetectionModel()
    fraud_detector.train(training_data)
    
    # Save model
    fraud_detector.save_model('models/fraud_detector.pkl')
    
    # Test on a normal user
    print("\n  Testing on normal user...")
    normal_user = training_data[0]
    result = fraud_detector.predict(normal_user)
    print(f"Is suspicious: {result['is_suspicious']}")
    print(f"Fraud score: {result['fraud_score']:.3f}")
    print(f"Confidence: {result['confidence']:.3f}")
    print(f"Reasons: {result['reasons']}")
    
    # Test on fraudulent user
    print("\n  Testing on fraudulent user...")
    fraud_user = training_data[100]
    result = fraud_detector.predict(fraud_user)
    print(f"Is suspicious: {result['is_suspicious']}")
    print(f"Fraud score: {result['fraud_score']:.3f}")
    print(f"Confidence: {result['confidence']:.3f}")
    print(f"Reasons: {result['reasons']}")
    
    print("\n   Fraud detection model ready!")