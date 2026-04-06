# generate_synthetic_users.py
# generates 500 fake users with 30 days of daily habits each
# outputs json and csv files to the datasets/ folder for testing
# each user has a dietary preference that affects their food choices
# daily habits include morning/evening commute, 3 meals and energy usage

import json
import random
from datetime import datetime, timedelta
import csv

# carbon emission factors per unit for each habit category
CARBON_SCORES = {
    "transport": {
        "walk": 0,
        "bicycle": 0,
        "electric_scooter": 0.05,
        "bus": 0.089,
        "metro": 0.041,
        "taxi": 0.21,
        "car": 0.192,
        "suv": 0.257
    },
    "food": {
        "vegan": 1.5,
        "vegetarian": 2.5,
        "pescatarian": 3.0,
        "chicken": 4.0,
        "pork": 5.5,
        "beef": 7.2
    },
    "energy": {
        "low": 2.0,
        "medium": 5.0,
        "high": 10.0
    }
}

CITIES = ["Dubai", "Abu Dhabi", "Sharjah", "Ajman"]
DIETARY_PREFS = ["vegan", "vegetarian", "pescatarian", "omnivore"]
FIRST_NAMES = ["Ahmed", "Fatima", "Mohammed", "Sara", "Ali", "Noura", "Omar", "Layla", 
               "Khalid", "Maryam", "Hassan", "Aisha", "Youssef", "Zainab", "Rashid",
               "Amira", "Tariq", "Huda", "Saeed", "Noor"]

def generate_user_profile(user_id):
    """Generate a realistic user profile"""
    dietary_pref = random.choice(DIETARY_PREFS)
    city = random.choice(CITIES)
    
    return {
        "user_id": user_id,
        "email": f"user{user_id}@ecofy.test",
        "name": f"{random.choice(FIRST_NAMES)} {user_id}",
        "age": random.randint(18, 65),
        "city": city,
        "dietary_preference": dietary_pref,
        "carbon_goal": round(random.uniform(100, 400), 2),
        "goal_timeframe": 90,
        "created_at": (datetime.now() - timedelta(days=random.randint(30, 90))).isoformat()
    }

def generate_daily_habits(user_profile, day_date):
    """creates a full day of habits: 2 commutes, 3 meals, 1 energy log
    food choices depend on the users dietary preference"""
    habits = []
    user_id = user_profile["user_id"]
    dietary_pref = user_profile["dietary_preference"]
    
    # Morning commute
    transport_mode = random.choices(
        list(CARBON_SCORES["transport"].keys()),
        weights=[10, 8, 3, 25, 20, 5, 25, 4]
    )[0]
    distance = round(random.uniform(5, 30), 1)
    carbon = CARBON_SCORES["transport"][transport_mode] * distance
    
    habits.append({
        "user_id": user_id,
        "habit_type": "transport",
        "habit_action": f"{transport_mode}",
        "carbon_score": round(carbon, 2),
        "distance_km": distance,
        "logged_at": (day_date + timedelta(hours=8)).isoformat()
    })
    
    # Evening commute
    carbon_evening = CARBON_SCORES["transport"][transport_mode] * distance
    habits.append({
        "user_id": user_id,
        "habit_type": "transport",
        "habit_action": f"{transport_mode}",
        "carbon_score": round(carbon_evening, 2),
        "distance_km": distance,
        "logged_at": (day_date + timedelta(hours=17)).isoformat()
    })
    
    # Meals - based on dietary preference
    meal_times = [
        ("breakfast", 7),
        ("lunch", 13),
        ("dinner", 20)
    ]
    
    for meal_name, hour in meal_times:
        if dietary_pref == "vegan":
            food_type = "vegan"
        elif dietary_pref == "vegetarian":
            food_type = random.choice(["vegan", "vegetarian"])
        elif dietary_pref == "pescatarian":
            food_type = random.choice(["vegan", "vegetarian", "pescatarian"])
        else:
            food_type = random.choice(list(CARBON_SCORES["food"].keys()))
        
        habits.append({
            "user_id": user_id,
            "habit_type": "food",
            "habit_action": f"{meal_name}_{food_type}",
            "carbon_score": CARBON_SCORES["food"][food_type],
            "logged_at": (day_date + timedelta(hours=hour)).isoformat()
        })
    
    # Energy usage
    energy_level = random.choices(
        list(CARBON_SCORES["energy"].keys()),
        weights=[15, 50, 35]
    )[0]
    
    habits.append({
        "user_id": user_id,
        "habit_type": "energy",
        "habit_action": f"{energy_level}_usage",
        "carbon_score": CARBON_SCORES["energy"][energy_level],
        "logged_at": (day_date + timedelta(hours=23)).isoformat()
    })
    
    return habits

def generate_complete_dataset(num_users=500, num_days=30):
    """Generate complete synthetic dataset"""
    print(f"Generating dataset for {num_users} users over {num_days} days...")
    
    users = []
    all_habits = []
    
    start_date = datetime.now() - timedelta(days=num_days)
    
    for user_id in range(1, num_users + 1):
        if user_id % 50 == 0:
            print(f"  Generated {user_id}/{num_users} users...")
        
        user_profile = generate_user_profile(user_id)
        users.append(user_profile)
        
        # Generate habits for each day
        for day_offset in range(num_days):
            current_day = start_date + timedelta(days=day_offset)
            daily_habits = generate_daily_habits(user_profile, current_day)
            all_habits.extend(daily_habits)
    
    return users, all_habits

def save_to_json(users, habits):
    """Save data to JSON files"""
    dataset = {
        "metadata": {
            "generated_at": datetime.now().isoformat(),
            "num_users": len(users),
            "num_habit_records": len(habits),
            "purpose": "ML training and testing"
        },
        "users": users,
        "habits": habits
    }
    
    with open("../datasets/synthetic_users_habits.json", "w") as f:
        json.dump(dataset, f, indent=2)
    
    print(f" Saved to synthetic_users_habits.json")

def save_to_csv(users, habits):
    """Save data to CSV files for easier analysis"""
    # Save users
    with open("../datasets/synthetic_users.csv", "w", newline='') as f:
        writer = csv.DictWriter(f, fieldnames=users[0].keys())
        writer.writeheader()
        writer.writerows(users)
    
    # Save habits
    with open("../datasets/synthetic_habits.csv", "w", newline='') as f:
        writer = csv.DictWriter(f, fieldnames=habits[0].keys())
        writer.writeheader()
        writer.writerows(habits)
    
    print(f"Saved to CSV files")

def calculate_statistics(users, habits):
    """Calculate and display statistics"""
    print("\nDATASET STATISTICS:")
    print(f"  Total Users: {len(users)}")
    print(f"  Total Habit Records: {len(habits)}")
    
    # City distribution
    cities = {}
    for user in users:
        city = user["city"]
        cities[city] = cities.get(city, 0) + 1
    
    print(f"\n  City Distribution:")
    for city, count in cities.items():
        print(f"    {city}: {count} users")
    
    # Calculate average carbon per user
    user_carbon = {}
    for habit in habits:
        uid = habit["user_id"]
        user_carbon[uid] = user_carbon.get(uid, 0) + habit["carbon_score"]
    
    avg_carbon = sum(user_carbon.values()) / len(user_carbon)
    print(f"\n  Average Carbon per User (30 days): {avg_carbon:.2f} kg CO2")
    print(f"  Average Daily Carbon: {avg_carbon/30:.2f} kg CO2")

if __name__ == "__main__":
    print(" EcoFy Synthetic User Data Generator")
    print("=" * 50)
    
    # Generate data
    users, habits = generate_complete_dataset(num_users=500, num_days=30)
    
    # Save to files
    save_to_json(users, habits)
    save_to_csv(users, habits)
    
    # Show statistics
    calculate_statistics(users, habits)
    
    print("\nDataset generation complete!")
    print("\nGenerated files:")
    print("datasets/synthetic_users_habits.json (complete dataset)")
    print("datasets/synthetic_users.csv (users only)")
    print("datasets/synthetic_habits.csv (habits only)")