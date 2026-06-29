# generate_synthetic_data.py
# creates fake but realistic user habit data for training the ml models
# 500 users x 30 days = 15000 records with 3 lifestyle profiles
# each user has a primary transport mode and diet based on their lifestyle type
# carbon values are calculated from real emission factors
# gaussian noise is added to simulate real-world measurement uncertainty and
# behavioural inconsistency (e.g. inaccurate self-reporting, varying appliance
# efficiency, route detours). a small percentage of labels are also flipped to
# model ambiguous boundary cases where two sources are close in magnitude.

import pandas as pd
import numpy as np
import json
from datetime import datetime, timedelta

# noise parameters – tune these to control dataset realism
CARBON_NOISE_STD = 0.15        # 15% relative std-dev on each carbon value
LABEL_FLIP_RATE  = 0.05        # 5% of rows get their label randomly flipped
DISTANCE_NOISE_STD = 0.10      # 10% jitter on distance
ENERGY_NOISE_STD   = 0.12      # 12% jitter on energy usage
MEAL_SKIP_RATE     = 0.08      # 8% chance a user skips a meal (2 meals instead of 3)

def generate_synthetic_data(num_users=500, days_per_user=30):
    """
    Generate synthetic user habit data for training ML model.
    Adds realistic noise to features and labels to avoid overly
    deterministic patterns that would inflate accuracy.

    Parameters:
    - num_users: Number of unique users to simulate
    - days_per_user: Number of days of data per user

    Returns:
    - DataFrame with synthetic user habits
    """

    print(f"Generating data for {num_users} users over {days_per_user} days...")

    # Define possible values for each feature
    transport_modes = ['car', 'bus', 'metro', 'bike', 'walk', 'taxi']
    meal_types = ['meat', 'vegetarian', 'vegan']
    cities = ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman']
    lifestyle_types = ['high_emitter', 'average', 'low_emitter']

    # real world emission factors in kg CO2 per unit
    transport_carbon = {
        'car': 2.5,      # per 10km
        'bus': 0.8,
        'metro': 0.5,
        'bike': 0.0,
        'walk': 0.0,
        'taxi': 3.0
    }

    meal_carbon = {
        'meat': 7.0,     # per meal
        'vegetarian': 1.5,
        'vegan': 1.0
    }

    data_records = []
    user_id = 1

    for user in range(num_users):
        # each user gets a city and lifestyle type
        # 60% are average, 20% high emitter, 20% low emitter
        city = np.random.choice(cities)
        lifestyle = np.random.choice(lifestyle_types, p=[0.2, 0.6, 0.2])

        # transport and food preferences depend on lifestyle
        if lifestyle == 'high_emitter':
            primary_transport = np.random.choice(['car', 'taxi'], p=[0.7, 0.3])
        elif lifestyle == 'low_emitter':
            primary_transport = np.random.choice(['metro', 'bus', 'bike', 'walk'], p=[0.3, 0.3, 0.2, 0.2])
        else:
            primary_transport = np.random.choice(['car', 'bus', 'metro'], p=[0.4, 0.3, 0.3])

        # Dietary preference
        if lifestyle == 'high_emitter':
            primary_meal = 'meat'
        elif lifestyle == 'low_emitter':
            primary_meal = np.random.choice(['vegetarian', 'vegan'], p=[0.5, 0.5])
        else:
            primary_meal = np.random.choice(['meat', 'vegetarian'], p=[0.6, 0.4])

        # per-user bias: some people consistently over/under-report
        user_energy_bias = np.random.normal(1.0, 0.08)   # ±8% personal baseline shift
        user_distance_bias = np.random.normal(1.0, 0.06)  # ±6% personal baseline shift

        # Generate daily records
        start_date = datetime.now() - timedelta(days=days_per_user)

        for day in range(days_per_user):
            current_date = start_date + timedelta(days=day)
            is_weekend = current_date.weekday() >= 5  # Saturday=5, Sunday=6

            # Transport varies slightly each day
            if np.random.random() < 0.7:  # 70% use primary transport
                daily_transport = primary_transport
            else:
                daily_transport = np.random.choice(transport_modes)

            # Meal type varies
            if np.random.random() < 0.8:  # 80% follow primary diet
                daily_meal = primary_meal
            else:
                daily_meal = np.random.choice(meal_types)

            # Distance traveled (km) with noise
            if daily_transport in ['car', 'taxi']:
                distance = np.random.uniform(20, 80)
            elif daily_transport in ['bus', 'metro']:
                distance = np.random.uniform(10, 40)
            else:  # bike, walk
                distance = np.random.uniform(2, 10)

            # Reduce distance on weekends
            if is_weekend:
                distance *= 0.6

            # apply per-user bias + daily jitter to distance
            distance *= user_distance_bias
            distance *= max(0.3, np.random.normal(1.0, DISTANCE_NOISE_STD))

            # Energy usage (kWh) - UAE average is 30-50 kWh/day for households
            base_energy = np.random.uniform(25, 55)
            if city == 'Dubai':  # Dubai uses more AC
                base_energy *= 1.2

            # apply per-user bias + daily jitter to energy
            base_energy *= user_energy_bias
            base_energy *= max(0.3, np.random.normal(1.0, ENERGY_NOISE_STD))

            # Shopping frequency (times per week)
            shopping_freq = np.random.randint(1, 5)

            # number of meals: occasionally people skip a meal
            num_meals = 2 if np.random.random() < MEAL_SKIP_RATE else 3

            # Calculate carbon for transport
            transport_carbon_value = (distance / 10) * transport_carbon[daily_transport]

            # Calculate carbon for meals
            meal_carbon_value = num_meals * meal_carbon[daily_meal]

            # Calculate carbon for energy
            energy_carbon_value = base_energy * 0.5  # UAE grid: 0.5 kg CO2 per kWh

            # add gaussian noise to carbon values to simulate measurement uncertainty
            # (smart meter inaccuracy, emission factor variability, estimation error)
            transport_carbon_value *= max(0.1, np.random.normal(1.0, CARBON_NOISE_STD))
            meal_carbon_value      *= max(0.1, np.random.normal(1.0, CARBON_NOISE_STD))
            energy_carbon_value    *= max(0.1, np.random.normal(1.0, CARBON_NOISE_STD))

            # Total daily carbon
            total_daily_carbon = transport_carbon_value + meal_carbon_value + energy_carbon_value

            # this is what the classifier will learn to predict
            carbon_sources = {
                'transport': transport_carbon_value,
                'food': meal_carbon_value,
                'energy': energy_carbon_value
            }
            top_carbon_source = max(carbon_sources, key=carbon_sources.get)

            # randomly flip a small % of labels to simulate ambiguous boundary cases
            # where two carbon sources are close in value
            if np.random.random() < LABEL_FLIP_RATE:
                other_sources = [s for s in carbon_sources if s != top_carbon_source]
                top_carbon_source = np.random.choice(other_sources)

            # Create record
            record = {
                'user_id': user_id,
                'date': current_date.strftime('%Y-%m-%d'),
                'city': city,
                'lifestyle_type': lifestyle,
                'daily_transport_mode': daily_transport,
                'daily_meals_type': daily_meal,
                'daily_distance_km': round(distance, 2),
                'energy_usage_kwh': round(base_energy, 2),
                'shopping_frequency': shopping_freq,
                'is_weekend': is_weekend,
                'transport_carbon': round(transport_carbon_value, 2),
                'food_carbon': round(meal_carbon_value, 2),
                'energy_carbon': round(energy_carbon_value, 2),
                'total_daily_carbon': round(total_daily_carbon, 2),
                'top_carbon_source': top_carbon_source
            }

            data_records.append(record)

        user_id += 1

        # Progress indicator
        if (user + 1) % 100 == 0:
            print(f"Generated data for {user + 1} users...")

    df = pd.DataFrame(data_records)
    print(f"\nDataset created: {len(df)} records")
    print(f"Date range: {df['date'].min()} to {df['date'].max()}")

    return df

def main():
    import os
    
    print("=" * 60)
    print("ECOFY ML ENGINE - SYNTHETIC DATA GENERATOR")
    print("=" * 60)
    
    # Create data directory if it doesn't exist
    if not os.path.exists('data'):
        os.makedirs('data')
        print("Created data directory")
    
    # Generate dataset
    df = generate_synthetic_data(num_users=500, days_per_user=30)
    
    # Save to CSV - use os.path.join for cross-platform compatibility
    output_path = os.path.join('data', 'synthetic_user_habits.csv')
    df.to_csv(output_path, index=False)
    print(f"\nDataset saved to: {output_path}")
    
    # Display statistics
    print("\n" + "=" * 60)
    print("DATASET STATISTICS")
    print("=" * 60)
    print(f"Total records: {len(df)}")
    print(f"Unique users: {df['user_id'].nunique()}")
    print(f"Date range: {df['date'].min()} to {df['date'].max()}")
    print(f"\nTop carbon sources distribution:")
    print(df['top_carbon_source'].value_counts())
    print(f"\nTransport modes distribution:")
    print(df['daily_transport_mode'].value_counts())
    print(f"\nCities distribution:")
    print(df['city'].value_counts())
    
    # Save summary statistics
    summary = {
        'total_records': len(df),
        'unique_users': int(df['user_id'].nunique()),
        'date_range': {
            'start': df['date'].min(),
            'end': df['date'].max()
        },
        'avg_daily_carbon': float(df['total_daily_carbon'].mean()),
        'top_carbon_sources': df['top_carbon_source'].value_counts().to_dict(),
        'transport_modes': df['daily_transport_mode'].value_counts().to_dict(),
        'cities': df['city'].value_counts().to_dict()
    }
    
    summary_path = os.path.join('data', 'dataset_summary.json')
    with open(summary_path, 'w') as f:
        json.dump(summary, f, indent=2)
    
    print(f"\nSummary saved to: {summary_path}")
    print("=" * 60)

if __name__ == "__main__":
    main()