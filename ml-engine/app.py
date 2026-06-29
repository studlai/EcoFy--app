# ecofy ml service - flask api
# this is the main server for all machine learning features in the app
# it loads trained models on startup and exposes endpoints for:
#   recommendations, carbon source prediction, 7 day trend, 12 month forecast,
#   fraud detection, and natural language habit parsing
# runs on port 5000 and the node backend calls it from port 5001

from flask import Flask, request, jsonify
import pandas as pd
import numpy as np
import joblib
import pickle
import os
import re
from datetime import datetime, timedelta
from src.fraud_detection_model import FraudDetectionModel

# flask app setup

app = Flask(__name__)
app.config['JSON_SORT_KEYS'] = False

# manually adding cors headers since we dont use flask-cors
@app.after_request
def after_request(response):
    response.headers.add('Access-Control-Allow-Origin', '*')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
    return response

# load all ml models when the server starts up
# if any model fails to load the server still starts but those endpoints wont work

print("Starting EcoFy ML Service...")
print("Loading ML models...")

try:
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    MODELS_DIR = os.path.join(BASE_DIR, 'models')

    # these are the core models trained by train_models.py
    carbon_source_classifier = joblib.load(os.path.join(MODELS_DIR, 'carbon_source_classifier.pkl'))
    trend_predictor = joblib.load(os.path.join(MODELS_DIR, 'trend_predictor.pkl'))
    label_encoders = joblib.load(os.path.join(MODELS_DIR, 'label_encoders.pkl'))
    scaler = joblib.load(os.path.join(MODELS_DIR, 'scaler.pkl'))
    
    MODELS_LOADED = True
    print(" All models loaded successfully!")
    
except Exception as e:
    MODELS_LOADED = False
    print(f" Error loading models: {str(e)}")
    print(" Server will start but predictions will fail")

# isolation forest model for detecting suspicious user activity
try:
    fraud_detector = FraudDetectionModel()
    fraud_detector.load_model(os.path.join(MODELS_DIR, 'fraud_detector.pkl'))
    print("Fraud detection model loaded")
except Exception as e:
    print(f"  Fraud detector not loaded: {e}")
    fraud_detector = None

# 12 ridge regression models (one per month) for yearly carbon forecast
try:
    with open(os.path.join(MODELS_DIR, 'year_predictor.pkl'), 'rb') as f:
        year_predictor = pickle.load(f)
    YEAR_PREDICTOR_LOADED = True
    print("  Year predictor loaded (12-month forecast)")
except Exception as e:
    year_predictor = None
    YEAR_PREDICTOR_LOADED = False
    print(f"  Year predictor not loaded: {e}")


# we fetch user habits through the node backend instead of connecting to postgres directly
# psycopg2 doesnt support python 3.14 so this was the workaround
# if the backend is down we return None and the endpoint handles it

NODE_BACKEND_URL = "http://localhost:5001"  # Your Node.js backend (port 5001)

def get_user_habits_from_db(user_id, days=90):
    """fetch user habits from node backend, returns None on failure"""
    try:
        import http.client
        import json

        conn = http.client.HTTPConnection("localhost", 5001, timeout=5)
        conn.request("GET", f"/api/habits/user/{user_id}?days={days}",
                      headers={"Content-Type": "application/json"})
        resp = conn.getresponse()
        raw = resp.read().decode()
        conn.close()

        data = json.loads(raw)
        if data and isinstance(data, list) and len(data) > 0:
            return data
        elif isinstance(data, dict) and "habits" in data:
            return data["habits"]
        return None
    except Exception as e:
        print(f"  Could not fetch from Node.js backend: {e}", flush=True)
        return None


# helper functions for the 12 month year predictor
# takes a window of daily habits and computes stats like mean, std, trend slope

def extract_prediction_features(habits_df):
    """extract features for year predictor"""
    window = habits_df.sort_values("date").tail(year_predictor["window_days"])
    if len(window) < 7:
        return None, "Need at least 7 days of data"
    
    features = {}
    for col in ["transport_co2", "food_co2", "energy_co2", "total_co2"]:
        features[f"{col}_mean"] = float(window[col].mean())
        features[f"{col}_std"] = float(window[col].std()) if len(window) > 1 else 0.0
    
    # linear fit to get the slope, tells us if carbon is going up or down
    x = np.arange(len(window))
    slope = np.polyfit(x, window["total_co2"].values, 1)[0] if len(window) > 1 else 0
    features["total_co2_trend"] = float(slope)
    
    weekend = window[window["is_weekend"] == 1]["total_co2"].mean()
    weekday = window[window["is_weekend"] == 0]["total_co2"].mean()
    features["weekend_weekday_ratio"] = float(weekend / max(weekday, 0.01)) if not pd.isna(weekend) else 1.0
    features["window_end_month"] = int(pd.Timestamp(window["date"].max()).month)
    
    feature_vector = [features.get(name, 0) for name in year_predictor["feature_names"]]
    return np.array(feature_vector).reshape(1, -1), None


def generate_sample_habits_for_demo(user_id):
    """fallback demo data when the database has no habits for this user
    generates 90 days of fake UAE lifestyle data with seasonal energy patterns"""
    np.random.seed(hash(str(user_id)) % 2**32)
    habits = []
    today = datetime.now()
    for i in range(90):
        date = today - timedelta(days=89 - i)
        month = date.month
        dow = date.weekday()
        is_weekend = 1 if dow in [4, 5] else 0
        # energy goes up in summer months because of AC usage in the UAE
        energy_mult = {
            1: 1.0, 2: 1.0, 3: 1.05, 4: 1.15, 5: 1.25,
            6: 1.40, 7: 1.40, 8: 1.40, 9: 1.35,
            10: 1.15, 11: 1.05, 12: 1.0
        }.get(month, 1.0)
        wt = 0.5 if is_weekend else 1.0
        transport_co2 = round(34 * 0.21 * wt * np.random.lognormal(0, 0.2), 3)
        food_co2 = round(2.1 * (1.2 if is_weekend else 1.0) * np.random.lognormal(0, 0.15), 3)
        energy_co2 = round(18 * 0.43 * energy_mult * np.random.lognormal(0, 0.12), 3)
        habits.append({
            "date": date.strftime("%Y-%m-%d"),
            "day_of_week": dow,
            "month": month,
            "is_weekend": is_weekend,
            "transport_co2": transport_co2,
            "food_co2": food_co2,
            "energy_co2": energy_co2,
            "total_co2": round(transport_co2 + food_co2 + energy_co2, 3),
        })
    return habits


# habit text parser
# this is the nlp part of the app, users type something like "walked 3km to uni"
# and we figure out what activity it is and extract the distance/quantity
# its keyword based, not a real nlp model, but works surprisingly well

ACTIVITY_KEYWORDS = {
    # Transport
    "bus":      ["bus", "minibus", "coach", "public transport", "rta bus"],
    "walk":     ["walk", "walked", "walking", "on foot", "stroll", "strolled", "hike", "hiked"],
    "bicycle":  ["cycl", "bike", "biked", "bicycle", "biking", "scooter", "e-bike"],
    "metro":    ["metro", "train", "rail", "subway", "tube", "tram"],
    "carpool":  ["carpool", "car pool", "shared ride", "rideshare", "shared car", "pool"],
    "car":      ["drove", "drive", "car", "vehicle", "private car", "driving", "taxi", "uber", "cab"],
    # Food
    "vegetables": ["veggi", "salad", "vegetable", "vegan", "plant", "greens", "lettuce", "broccoli",
                   "cauliflower", "vegetarian", "hummus", "falafel"],
    "fruits":     ["fruit", "apple", "banana", "orange", "mango", "berries", "dates", "grapes"],
    "fish":       ["fish", "salmon", "tuna", "shrimp", "seafood", "prawn", "hammour", "squid"],
    "rice":       ["rice", "grain", "bread", "wheat", "pasta", "noodle", "cereal", "oat", "quinoa"],
    "chicken":    ["chicken", "poultry", "turkey", "grilled chicken", "shawarma"],
    "beef":       ["beef", "steak", "burger", "lamb", "mutton", "red meat", "kofta", "kebab", "meat"],
    # Energy
    "solar_panel":    ["solar", "panel", "photovoltaic", "pv", "solar power"],
    "led_bulb":       ["led", "light", "bulb", "lamp", "lighting"],
    "ac_efficient":   ["ac", "air con", "aircon", "cooling", "air conditioning", "24 degree", "24°"],
    "unplug_devices": ["unplug", "plug", "standby", "charger", "device", "appliance", "socket"],
    # Waste
    "recycle_plastic": ["plastic", "bottle", "recycled plastic", "recycle plastic", "pet bottle"],
    "recycle_paper":   ["paper", "cardboard", "newspaper", "magazine", "carton"],
    "compost":         ["compost", "food waste", "organic waste", "decompost", "food scrap"],
}

# maps each activity to its category so we know what type of habit it is
ACTIVITY_TYPE = {
    "bus": "transport", "walk": "transport", "bicycle": "transport",
    "metro": "transport", "carpool": "transport", "car": "transport",
    "vegetables": "food", "fruits": "food", "fish": "food",
    "rice": "food", "chicken": "food", "beef": "food",
    "solar_panel": "energy", "led_bulb": "energy", "ac_efficient": "energy",
    "unplug_devices": "energy",
    "recycle_plastic": "waste", "recycle_paper": "waste", "compost": "waste",
}

# what parameter each activity expects (distance for transport, kg for food, etc)
ACTIVITY_PARAM = {
    "bus": "distance_km", "walk": "distance_km", "bicycle": "distance_km",
    "metro": "distance_km", "carpool": "distance_km", "car": "distance_km",
    "vegetables": "quantity_kg", "fruits": "quantity_kg", "fish": "quantity_kg",
    "rice": "quantity_kg", "chicken": "quantity_kg", "beef": "quantity_kg",
    "solar_panel": "duration_hours", "led_bulb": "duration_hours",
    "ac_efficient": "duration_hours", "unplug_devices": "duration_hours",
    "recycle_plastic": "quantity_kg", "recycle_paper": "quantity_kg",
    "compost": "quantity_kg",
}

# fallback values when we cant extract a number from the text
ACTIVITY_DEFAULTS = {
    "bus": 5.0, "walk": 2.0, "bicycle": 5.0, "metro": 8.0,
    "carpool": 10.0, "car": 10.0,
    "vegetables": 0.3, "fruits": 0.3, "fish": 0.2,
    "rice": 0.2, "chicken": 0.2, "beef": 0.2,
    "solar_panel": 8.0, "led_bulb": 5.0, "ac_efficient": 4.0, "unplug_devices": 24.0,
    "recycle_plastic": 1.0, "recycle_paper": 1.0, "compost": 0.5,
}

ACTIVITY_LABELS = {
    "bus": "Bus / Minibus", "walk": "Walking", "bicycle": "Cycling",
    "metro": "Metro / Train", "carpool": "Carpooling", "car": "Private Car",
    "vegetables": "Veggie Meal", "fruits": "Fruits", "fish": "Fish Meal",
    "rice": "Rice / Grains", "chicken": "Chicken Meal", "beef": "Beef / Red Meat",
    "solar_panel": "Solar Power", "led_bulb": "LED Lighting",
    "ac_efficient": "Eco AC", "unplug_devices": "Unplugged Devices",
    "recycle_plastic": "Recycled Plastic", "recycle_paper": "Recycled Paper",
    "compost": "Composted Food",
}


def parse_habit_text(text):
    """takes free text like "drove 15km to work" and returns structured habit data
    scores each activity by how many keywords match then extracts the numeric value"""
    text_lower = text.lower()

    # score each activity by how many of its keywords appear in the text
    best_activity = None
    best_score = 0

    for activity, keywords in ACTIVITY_KEYWORDS.items():
        score = sum(1 for kw in keywords if kw in text_lower)
        if score > best_score:
            best_score = score
            best_activity = activity

    if not best_activity:
        return {"error": "Could not detect an activity from this description."}

    activity_type = ACTIVITY_TYPE[best_activity]
    param = ACTIVITY_PARAM[best_activity]
    value = None
    confidence = "medium"

    # value extraction: try most specific units first then fall back to bare numbers
    # grams first, convert to kg
    gram_match = re.search(r'(\d+\.?\d*)\s*(?:g|gram|grams)\b', text_lower)
    if gram_match:
        value = float(gram_match.group(1)) / 1000.0
        confidence = "high"

    # extract value with unit (km, kg, hours)
    if value is None:
        unit_patterns = [
            (r'(\d+\.?\d*)\s*(?:km|kilometer|kilometre|kms)', 1.0),
            (r'(\d+\.?\d*)\s*(?:kg|kilogram|kilo)',            1.0),
            (r'(\d+\.?\d*)\s*(?:hr|hour|hours|hrs)',           1.0),
        ]
        for pattern, multiplier in unit_patterns:
            m = re.search(pattern, text_lower)
            if m:
                value = float(m.group(1)) * multiplier
                confidence = "high"
                break

    # word-based numbers (one, two, half, etc)
    if value is None:
        word_nums = {
            "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
            "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
            "half": 0.5, "quarter": 0.25,
        }
        for word, num in word_nums.items():
            if word in text_lower:
                value = num
                confidence = "medium"
                break

    # bare number as last resort
    if value is None:
        m = re.search(r'\b(\d+\.?\d*)\b', text_lower)
        if m:
            value = float(m.group(1))
            confidence = "low"
        else:
            value = ACTIVITY_DEFAULTS[best_activity]
            confidence = "low"

    # clamp values so nobody logs 9999km or negative distances
    max_values = {"distance_km": 500.0, "quantity_kg": 10.0, "duration_hours": 24.0}
    value = min(max(value, 0.01), max_values.get(param, 100.0))
    value = round(value, 2)

    # build summary string
    unit_labels = {"distance_km": "km", "quantity_kg": "kg", "duration_hours": "hours"}
    unit = unit_labels.get(param, "")
    summary = f"Detected: {ACTIVITY_LABELS[best_activity]} , {value} {unit}"

    result = {
        "activity": best_activity,
        "type": activity_type,
        "param": param,
        "value": value,
        "confidence": confidence,
        "summary": summary,
    }
    # Also set the specific field name so the mobile app can read it directly
    result[param] = value
    return result


# recommendation engine
# generates personalized carbon tips based on what the user just logged
# first rec is always about the current activity, rest are general suggestions

def _compute_habit_stats(user_habits):
    """crunches the users habit history into counts and averages
    that the recommendation functions use to fill in real numbers"""

    n = len(user_habits)

    transport_carbon_vals = [h.get('transport_carbon', 0) for h in user_habits]
    food_carbon_vals = [h.get('food_carbon', 0) for h in user_habits]
    energy_carbon_vals = [h.get('energy_carbon', 0) for h in user_habits]
    distance_vals = [h.get('distance_km', 0) for h in user_habits]

    transport_modes = [h.get('transport_mode', 'none') for h in user_habits]
    meal_types = [h.get('meal_type', 'none') for h in user_habits]

    MEAT_KEYWORDS = {'meat', 'beef', 'lamb', 'chicken', 'red_meat', 'goat'}

    return {
        'n': n,
        'avg_transport_carbon': float(np.mean(transport_carbon_vals)) if n else 0,
        'avg_food_carbon': float(np.mean(food_carbon_vals)) if n else 0,
        'avg_energy_carbon': float(np.mean(energy_carbon_vals)) if n else 0,
        'avg_distance': float(np.mean(distance_vals)) if n else 0,
        'total_transport_carbon': sum(transport_carbon_vals),
        'total_food_carbon': sum(food_carbon_vals),
        'total_energy_carbon': sum(energy_carbon_vals),
        'car_count': transport_modes.count('car'),
        'bus_count': transport_modes.count('bus'),
        'walk_count': transport_modes.count('walk'),
        'bicycle_count': transport_modes.count('bicycle'),
        'metro_count': transport_modes.count('metro'),
        'carpool_count': transport_modes.count('carpool'),
        'meat_count': sum(1 for m in meal_types if m in MEAT_KEYWORDS),
        'veg_count': sum(1 for m in meal_types if m == 'vegetables'),
        'fruit_count': sum(1 for m in meal_types if m == 'fruits'),
        'fish_count': sum(1 for m in meal_types if m == 'fish'),
        'rice_count': sum(1 for m in meal_types if m == 'rice'),
        'green_transport': sum(1 for m in transport_modes if m in ('bus', 'walk', 'bicycle', 'metro', 'carpool')),
    }


def _activity_recommendation(activity, category, s):
    """returns a recommendation specific to whatever the user just logged
    for example if they logged "car" it suggests switching to public transport
    uses the stats dict to plug in the users actual numbers"""

    n = max(s['n'], 1)

    # --- transport ---
    if activity == 'car':
        avg = s['avg_transport_carbon']
        saved_year = avg * 0.6 * 365 if avg > 0 else 438.0
        return {
            'category': 'transport',
            'title': 'Reduce Your Car Trips',
            'description': f'Based on your last {n} habits, your car trips average {avg:.1f} kg CO2 each. Switching to metro or bus for these trips could save {saved_year:.0f} kg CO2 per year.',
            'impact_kg_co2_year': round(saved_year, 1),
            'difficulty': 'medium',
            'feasibility_score': 75,
        }

    if activity == 'bus':
        trips = s['bus_count']
        saved_per = 1.8
        total_saved = trips * saved_per
        return {
            'category': 'transport',
            'title': 'Great Choice Taking the Bus',
            'description': f'You have taken the bus {trips} time{"s" if trips != 1 else ""} recently. Each bus trip saves about {saved_per} kg CO2 compared to driving, that is {total_saved:.1f} kg CO2 saved so far. Keep it up!',
            'impact_kg_co2_year': round(saved_per * 250, 1),
            'difficulty': 'easy',
            'feasibility_score': 90,
        }

    if activity == 'walk':
        trips = s['walk_count']
        saved_per = 2.3
        total_saved = trips * saved_per
        return {
            'category': 'transport',
            'title': 'Walking is the Greenest Choice',
            'description': f'You have walked {trips} time{"s" if trips != 1 else ""} recently with zero emissions each time. That is {total_saved:.1f} kg CO2 saved compared to driving. Walking 2 km daily saves about {saved_per * 365:.0f} kg CO2 per year.',
            'impact_kg_co2_year': round(saved_per * 365, 1),
            'difficulty': 'easy',
            'feasibility_score': 95,
        }

    if activity == 'bicycle':
        trips = s['bicycle_count']
        saved_per = 2.3
        total_saved = trips * saved_per
        return {
            'category': 'transport',
            'title': 'Cycling Champion',
            'description': f'You have cycled {trips} time{"s" if trips != 1 else ""} recently. Each ride saves about {saved_per} kg CO2 vs driving. Your cycling has saved {total_saved:.1f} kg CO2 so far.',
            'impact_kg_co2_year': round(saved_per * 250, 1),
            'difficulty': 'easy',
            'feasibility_score': 85,
        }

    if activity == 'metro':
        trips = s['metro_count']
        saved_per = 2.0
        total_saved = trips * saved_per
        return {
            'category': 'transport',
            'title': 'Smart Move Using the Metro',
            'description': f'You have used the metro {trips} time{"s" if trips != 1 else ""} recently. Metro produces 80% less CO2 than driving, saving you {total_saved:.1f} kg CO2 so far.',
            'impact_kg_co2_year': round(saved_per * 250, 1),
            'difficulty': 'easy',
            'feasibility_score': 90,
        }

    if activity == 'carpool':
        trips = s['carpool_count']
        saved_per = 1.2
        total_saved = trips * saved_per
        return {
            'category': 'transport',
            'title': 'Carpooling Cuts Emissions in Half',
            'description': f'You have carpooled {trips} time{"s" if trips != 1 else ""} recently, saving {total_saved:.1f} kg CO2 by splitting the ride. Carpooling daily saves about {saved_per * 250:.0f} kg CO2 per year.',
            'impact_kg_co2_year': round(saved_per * 250, 1),
            'difficulty': 'easy',
            'feasibility_score': 80,
        }

    # --- food ---
    if activity == 'vegetables':
        count = s['veg_count']
        saved_per = 1.5
        total_saved = count * saved_per
        return {
            'category': 'food',
            'title': 'Plant-Powered Meals',
            'description': f'You have logged vegetables {count} time{"s" if count != 1 else ""} recently. Each veggie meal saves about {saved_per} kg CO2 compared to a meat meal. Total saved so far: {total_saved:.1f} kg CO2.',
            'impact_kg_co2_year': round(saved_per * 365, 1),
            'difficulty': 'easy',
            'feasibility_score': 95,
        }

    if activity == 'fruits':
        count = s['fruit_count']
        saved_per = 1.0
        total_saved = count * saved_per
        return {
            'category': 'food',
            'title': 'Fruits: Low Carbon, High Impact',
            'description': f'You have logged fruits {count} time{"s" if count != 1 else ""} recently. Fruits have one of the lowest carbon footprints of any food. Your fruit choices have saved roughly {total_saved:.1f} kg CO2 compared to processed snacks.',
            'impact_kg_co2_year': round(saved_per * 365, 1),
            'difficulty': 'easy',
            'feasibility_score': 95,
        }

    if activity in ('beef', 'lamb', 'red_meat', 'goat'):
        avg = s['avg_food_carbon']
        saved_year = avg * 0.7 * 365 if avg > 0 else 730.0
        return {
            'category': 'food',
            'title': 'Consider Lower-Carbon Protein',
            'description': f'Beef produces about 27 kg CO2 per kg, the highest of any common food. Based on your habits, switching 2 beef meals a week to chicken or fish could save {saved_year:.0f} kg CO2 per year.',
            'impact_kg_co2_year': round(saved_year, 1),
            'difficulty': 'medium',
            'feasibility_score': 70,
        }

    if activity == 'chicken':
        count = s['meat_count']
        return {
            'category': 'food',
            'title': 'Chicken is a Smarter Protein Choice',
            'description': f'Chicken produces about 6x less CO2 than beef. You have logged {count} meat meal{"s" if count != 1 else ""} recently. Swapping one more meal per week to veggies would save an extra 40 kg CO2 per year.',
            'impact_kg_co2_year': 40.0,
            'difficulty': 'easy',
            'feasibility_score': 85,
        }

    if activity == 'fish':
        count = s['fish_count']
        saved_per = 1.2
        total_saved = count * saved_per
        return {
            'category': 'food',
            'title': 'Fish: Low-Carbon Protein',
            'description': f'You have logged fish {count} time{"s" if count != 1 else ""} recently. Fish produces 5 to 10x less CO2 than beef, saving you {total_saved:.1f} kg CO2 compared to red meat alternatives.',
            'impact_kg_co2_year': round(saved_per * 200, 1),
            'difficulty': 'easy',
            'feasibility_score': 85,
        }

    if activity == 'rice':
        count = s['rice_count']
        return {
            'category': 'food',
            'title': 'Pair Rice with Veggies',
            'description': f'You have logged rice {count} time{"s" if count != 1 else ""} recently. Rice has a moderate carbon footprint from methane during cultivation. Pairing it with vegetables instead of meat cuts the overall meal impact by up to 60%.',
            'impact_kg_co2_year': 55.0,
            'difficulty': 'easy',
            'feasibility_score': 90,
        }

    # --- energy ---
    if activity == 'solar_panel':
        avg = s['avg_energy_carbon']
        return {
            'category': 'energy',
            'title': 'Solar is Your Biggest Energy Win',
            'description': f'A home solar setup offsets roughly 900 kg CO2 per year. Your average energy carbon is {avg:.1f} kg/day. Even partial solar use during peak hours (10am to 4pm) cuts grid dependency significantly.',
            'impact_kg_co2_year': 900.0,
            'difficulty': 'hard',
            'feasibility_score': 60,
        }

    if activity == 'led_bulb':
        avg = s['avg_energy_carbon']
        return {
            'category': 'energy',
            'title': 'LED Saves 75% Energy',
            'description': f'Switching your whole home to LED saves about 30 kg CO2 per year with zero effort. Your average daily energy carbon is {avg:.1f} kg. Make sure kitchen and bathroom bulbs are covered too.',
            'impact_kg_co2_year': 30.0,
            'difficulty': 'easy',
            'feasibility_score': 95,
        }

    if activity == 'ac_efficient':
        avg = s['avg_energy_carbon']
        saved_year = avg * 0.3 * 365 if avg > 0 else 164.0
        return {
            'category': 'energy',
            'title': 'Efficient AC Makes a Big Difference',
            'description': f'AC is the largest energy consumer in UAE homes. Your average energy carbon is {avg:.1f} kg/day. Setting the thermostat to 24C instead of 20C cuts consumption by about 40%, saving {saved_year:.0f} kg CO2 per year.',
            'impact_kg_co2_year': round(saved_year, 1),
            'difficulty': 'easy',
            'feasibility_score': 95,
        }

    if activity == 'unplug_devices':
        return {
            'category': 'energy',
            'title': 'Standby Mode Wastes 10% of Energy',
            'description': f'Devices on standby (TVs, chargers, microwaves) account for up to 10% of household energy. A power strip makes it easy to cut them all at once every night, saving about 146 kg CO2 per year.',
            'impact_kg_co2_year': 146.0,
            'difficulty': 'easy',
            'feasibility_score': 90,
        }

    # --- waste ---
    if activity == 'recycle_plastic':
        return {
            'category': 'waste',
            'title': 'Recycling Plastic Saves Energy',
            'description': f'Recycling one plastic bottle saves enough energy to power a phone for 25 minutes. Based on your {n} recent habits, consistent recycling can save about 73 kg CO2 per year.',
            'impact_kg_co2_year': 73.0,
            'difficulty': 'easy',
            'feasibility_score': 90,
        }

    if activity == 'recycle_paper':
        return {
            'category': 'waste',
            'title': 'Paper Recycling Saves Trees',
            'description': f'Making paper from recycled material uses 60% less energy than virgin wood pulp. Each kg of recycled paper saves about 0.9 kg CO2 and preserves trees that absorb carbon.',
            'impact_kg_co2_year': 55.0,
            'difficulty': 'easy',
            'feasibility_score': 90,
        }

    if activity == 'compost':
        return {
            'category': 'waste',
            'title': 'Composting Stops Methane',
            'description': f'Food waste in landfills releases methane, which is 25x more potent than CO2. Composting converts that same waste into soil with zero methane. Regular composting saves about 100 kg CO2 equivalent per year.',
            'impact_kg_co2_year': 100.0,
            'difficulty': 'medium',
            'feasibility_score': 75,
        }

    # fallback for unknown activities
    return {
        'category': category or 'transport',
        'title': 'Keep Tracking Your Habits',
        'description': f'Based on your last {n} habits, keep logging to get more personalized insights. Every habit tracked helps you understand your carbon footprint better.',
        'impact_kg_co2_year': 50.0,
        'difficulty': 'easy',
        'feasibility_score': 85,
    }


def _general_recommendations(s):
    """extra suggestions based on overall patterns, not tied to what was just logged
    checks things like: do they drive too much? eat too much meat? high energy use?"""

    recs = []
    n = max(s['n'], 1)

    if s['avg_transport_carbon'] > 2 and s['car_count'] > n * 0.3:
        recs.append({
            'category': 'transport',
            'title': 'Switch to Public Transport',
            'description': f'You use a car frequently. Switching to bus or metro could save {s["avg_transport_carbon"] * 0.6 * 365:.0f} kg CO2 per year.',
            'impact_kg_co2_year': round(s['avg_transport_carbon'] * 0.6 * 365, 1),
            'difficulty': 'medium',
            'feasibility_score': 75,
        })

    if s['avg_distance'] > 30:
        recs.append({
            'category': 'transport',
            'title': 'Consider Carpooling',
            'description': f'Your average travel distance is {s["avg_distance"]:.1f} km. Carpooling can cut emissions by 50%.',
            'impact_kg_co2_year': round(s['avg_transport_carbon'] * 0.5 * 365, 1),
            'difficulty': 'easy',
            'feasibility_score': 80,
        })

    if s['meat_count'] > n * 0.3:
        recs.append({
            'category': 'food',
            'title': 'Try Meatless Mondays',
            'description': f'You eat meat frequently. One meat-free day per week saves {s["avg_food_carbon"] * 0.3 * 52:.0f} kg CO2 annually.',
            'impact_kg_co2_year': round(s['avg_food_carbon'] * 0.3 * 52, 1),
            'difficulty': 'easy',
            'feasibility_score': 90,
        })

    if s['avg_energy_carbon'] > 3:
        recs.append({
            'category': 'energy',
            'title': 'Optimize AC Usage',
            'description': f'Your energy consumption is {s["avg_energy_carbon"]:.1f} kg CO2/day. Setting AC to 24C saves 30%.',
            'impact_kg_co2_year': round(s['avg_energy_carbon'] * 0.3 * 365, 1),
            'difficulty': 'easy',
            'feasibility_score': 95,
        })

    recs.sort(key=lambda x: x['impact_kg_co2_year'], reverse=True)
    return recs


def generate_recommendations(user_habits, current_activity=None, current_category=None):
    """main entry point for recommendations. combines activity specific + general tips
    caps at 5 total and tries to spread across different categories"""

    s = _compute_habit_stats(user_habits)
    recommendations = []

    # always produce a recommendation for the activity that was just logged
    if current_activity:
        primary = _activity_recommendation(current_activity, current_category, s)
        if primary:
            primary['priority'] = 1
            recommendations.append(primary)

    # add general threshold-based recs (different category from the primary)
    general = _general_recommendations(s)
    for rec in general:
        if recommendations and rec['category'] == recommendations[0]['category']:
            continue
        rec['priority'] = len(recommendations) + 1
        recommendations.append(rec)
        if len(recommendations) >= 5:
            break

    return recommendations

# api endpoints
# these are what the node backend calls when it needs ml predictions

@app.route('/', methods=['GET'])
def home():
    """api info"""
    return jsonify({
        'service': 'EcoFy ML Service',
        'version': '1.0.0',
        'status': 'running',
        'models_loaded': MODELS_LOADED,
        'year_predictor_loaded': YEAR_PREDICTOR_LOADED,
        'endpoints': {
            'health': 'GET /health',
            'recommendations': 'POST /api/ml/recommendations',
            'carbon_source': 'POST /api/ml/predict-carbon-source',
            'trend': 'POST /api/ml/predict-trend',
            'predict_year': 'POST /api/ml/predict-year',
            'fraud_detection': 'POST /api/ml/detect-fraud',
            'parse_habit': 'POST /api/ml/parse-habit',
        }
    })

@app.route('/health', methods=['GET'])
def health_check():
    """health check"""
    return jsonify({
        'status': 'healthy' if MODELS_LOADED else 'unhealthy',
        'models_loaded': MODELS_LOADED,
        'year_predictor_loaded': YEAR_PREDICTOR_LOADED,
        'fraud_detector_loaded': fraud_detector is not None,
        'timestamp': datetime.now().isoformat(),
        'uptime': 'running'
    })

@app.route('/api/ml/recommendations', methods=['POST'])
def get_recommendations():
    """get personalized recommendations"""
    
    try:
        data = request.json
        user_habits = data.get('user_habits', [])
        current_activity = data.get('current_activity', None)
        current_category = data.get('current_category', None)

        if not user_habits:
            return jsonify({
                'success': False,
                'error': 'No user habits provided'
            }), 400

        # Generate recommendations
        recommendations = generate_recommendations(
            user_habits,
            current_activity=current_activity,
            current_category=current_category,
        )
        
        # Calculate summary
        total_impact = sum([rec['impact_kg_co2_year'] for rec in recommendations])
        
        return jsonify({
            'success': True,
            'recommendations': recommendations,
            'summary': {
                'total_recommendations': len(recommendations),
                'total_potential_impact_kg_year': round(total_impact, 2)
            }
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/ml/predict-carbon-source', methods=['POST'])
def predict_carbon_source():
    """uses the random forest classifier to predict which category
    (transport/food/energy) is the users biggest emission source"""
    
    try:
        if not MODELS_LOADED:
            return jsonify({
                'success': False,
                'error': 'Models not loaded'
            }), 503
        
        data = request.json
        
        # Prepare input data
        input_data = pd.DataFrame([{
            'city': data.get('city', 'Dubai'),
            'transport_mode': data.get('transport_mode', 'car'),
            'meal_type': data.get('meal_type', 'meat'),
            'distance_km': float(data.get('distance_km', 0)),
            'energy_kwh': float(data.get('energy_kwh', 0)),
            'transport_carbon': float(data.get('transport_carbon', 0)),
            'food_carbon': float(data.get('food_carbon', 0)),
            'energy_carbon': float(data.get('energy_carbon', 0)),
            'shopping_frequency': int(data.get('shopping_frequency', 0)),
            'is_weekend': int(data.get('is_weekend', 0))
        }])
        
        # Encode categorical features
        for col in ['city', 'transport_mode', 'meal_type']:
            if col in label_encoders:
                try:
                    input_data[col] = label_encoders[col].transform(input_data[col])
                except:
                    # If value not seen during training, use most common
                    input_data[col] = 0
        
        # Scale numerical features
        numerical_cols = ['distance_km', 'energy_kwh', 'transport_carbon', 
                         'food_carbon', 'energy_carbon', 'shopping_frequency']
        input_data[numerical_cols] = scaler.transform(input_data[numerical_cols])
        
        # Make prediction
        prediction = carbon_source_classifier.predict(input_data)[0]
        probabilities = carbon_source_classifier.predict_proba(input_data)[0]
        
        # Get class names
        classes = carbon_source_classifier.classes_
        
        return jsonify({
            'success': True,
            'prediction': {
                'top_carbon_source': prediction,
                'confidence': round(float(max(probabilities) * 100), 2),
                'probabilities': {
                    classes[i]: round(float(probabilities[i] * 100), 2)
                    for i in range(len(classes))
                }
            }
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/ml/predict-trend', methods=['POST'])
def predict_trend():
    """takes the last few days of carbon data and fits a linear regression
    to predict the next 7 days. needs at least 3 days of history"""
    
    try:
        if not MODELS_LOADED:
            return jsonify({
                'success': False,
                'error': 'Models not loaded'
            }), 503
        
        data = request.json
        recent_carbon = data.get('recent_carbon', [])
        
        if len(recent_carbon) < 3:
            return jsonify({
                'success': False,
                'error': 'Need at least 3 days of data'
            }), 400
        
        # Prepare data for prediction
        recent_carbon = np.array(recent_carbon).reshape(-1, 1)
        days = np.array(range(len(recent_carbon))).reshape(-1, 1)
        
        # Fit trend on recent data
        trend_predictor.fit(days, recent_carbon)
        
        # Predict next 7 days
        future_days = np.array(range(len(recent_carbon), len(recent_carbon) + 7)).reshape(-1, 1)
        predictions = trend_predictor.predict(future_days).flatten()
        
        # Calculate trend
        avg_recent = float(np.mean(recent_carbon))
        avg_predicted = float(np.mean(predictions))
        change_percent = ((avg_predicted - avg_recent) / avg_recent) * 100
        
        if change_percent > 2:
            trend = 'increasing'
        elif change_percent < -2:
            trend = 'decreasing'
        else:
            trend = 'stable'
        
        return jsonify({
            'success': True,
            'prediction': {
                'next_7_days': [round(float(p), 2) for p in predictions],
                'trend': trend,
                'change_percent': round(change_percent, 2),
                'avg_recent': round(avg_recent, 2),
                'avg_predicted': round(avg_predicted, 2)
            }
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/ml/predict-year', methods=['POST'])
def predict_year():
    """12 month carbon forecast using ridge regression models
    fetches real habit data from the node backend, needs at least 7 days"""
    try:
        if not YEAR_PREDICTOR_LOADED:
            return jsonify({'success': False, 'error': 'Year predictor model not loaded'}), 503
        
        data = request.json
        user_id = data.get('userId')
        if not user_id:
            return jsonify({'success': False, 'error': 'userId is required'}), 400
        
        # Try to get real data from database via Node.js backend
        habits = get_user_habits_from_db(user_id, days=90)

        # If no real data, tell the user to log habits first
        if habits is None or len(habits) == 0:
            print(f"  No DB data for user {user_id}")
            return jsonify({
                'success': False,
                'error': 'Need at least 5 days of habit data. You have 0 days.',
                'days_logged': 0
            }), 400
        
        # Convert to DataFrame
        habits_df = pd.DataFrame(habits)
        habits_df["date"] = pd.to_datetime(habits_df["date"])
        
        # Ensure numeric columns
        for col in ["transport_co2", "food_co2", "energy_co2", "total_co2"]:
            if col not in habits_df.columns:
                habits_df[col] = 0
            habits_df[col] = pd.to_numeric(habits_df[col], errors="coerce").fillna(0)
        
        # Ensure total_co2 exists
        if habits_df["total_co2"].sum() == 0:
            habits_df["total_co2"] = habits_df["transport_co2"] + habits_df["food_co2"] + habits_df["energy_co2"]
        
        # Add is_weekend if missing
        if "is_weekend" not in habits_df.columns:
            habits_df["is_weekend"] = habits_df["date"].dt.weekday.isin([4, 5]).astype(int)
        
        # Check minimum data
        if len(habits_df) < 5:
            return jsonify({
                'success': False,
                'error': f'Need at least 5 days of habit data. You have {len(habits_df)} days.',
                'days_logged': len(habits_df)
            }), 400
        
        # Extract features and predict
        feature_vector, error = extract_prediction_features(habits_df)
        if error:
            return jsonify({'success': False, 'error': error}), 400
        
        feature_scaled = year_predictor["scaler"].transform(feature_vector)
        
        # Predict 12 months
        predictions = []
        today = datetime.now()
        for month_offset in range(1, 13):
            future_date = today + timedelta(days=30 * month_offset)
            month_label = future_date.strftime("%b %Y")
            model = year_predictor["models"][month_offset]
            predicted_kg = max(float(model.predict(feature_scaled)[0]), 0)
            predictions.append({
                "month": month_label,
                "predicted_kg": round(predicted_kg, 1),
                "month_number": future_date.month
            })
        
        # Summary statistics
        annual_total = sum(p["predicted_kg"] for p in predictions)
        best = min(predictions, key=lambda p: p["predicted_kg"])
        worst = max(predictions, key=lambda p: p["predicted_kg"])
        
        return jsonify({
            'success': True,
            'predictions': predictions,
            'annual_total_kg': round(annual_total, 1),
            'avg_monthly_kg': round(annual_total / 12, 1),
            'best_month': {'month': best['month'], 'predicted_kg': best['predicted_kg']},
            'worst_month': {'month': worst['month'], 'predicted_kg': worst['predicted_kg']},
            'days_of_data_used': len(habits_df)
        })
        
    except Exception as e:
        print(f"Predict-year error: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/ml/detect-fraud', methods=['POST'])
def detect_fraud():
    """runs the isolation forest model on user activity data
    returns whether its suspicious plus specific reasons why"""
    try:
        if fraud_detector is None:
            return jsonify({
                'success': False,
                'message': 'Fraud detection model not loaded'
            }), 500
        
        data = request.json
        user_id = data.get('user_id')
        user_activity = data.get('user_activity', {})
        
        if not user_activity:
            return jsonify({
                'success': False,
                'message': 'user_activity required'
            }), 400
        
        # Run fraud detection
        result = fraud_detector.predict(user_activity)
        
        return jsonify({
            'success': True,
            'user_id': user_id,
            'fraud_detection': result
        })
        
    except Exception as e:
        print(f"Fraud detection error: {e}")
        return jsonify({
            'success': False,
            'message': 'Fraud detection failed',
            'error': str(e)
        }), 500


@app.route('/api/ml/parse-habit', methods=['POST'])
def parse_habit():
    """the smart log feature, takes natural text and returns structured habit data
    called from the mobile app when users type instead of selecting from the menu"""
    try:
        data = request.get_json()
        if not data or 'text' not in data:
            return jsonify({"error": "text field is required"}), 400

        text = str(data['text']).strip()
        if not text:
            return jsonify({"error": "text cannot be empty"}), 400

        result = parse_habit_text(text)
        return jsonify(result)

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# run server

if __name__ == '__main__':
    print("\nEcoFy ML Service")
    print(f"Server starting on http://localhost:5000")
    print(f"Models loaded: {MODELS_LOADED}")
    print(f"Year predictor: {YEAR_PREDICTOR_LOADED}\n")
    
    app.run(
        host='0.0.0.0',
        port=5000,
        debug=True
    )