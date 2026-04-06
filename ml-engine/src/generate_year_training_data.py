# generate_year_training_data.py
# generates 1 year of daily carbon data for 2 UAE user profiles
# user 1 is an office worker who drives (higher emissions)
# user 2 is a uni student who takes the metro (lower emissions)
# includes seasonal patterns: energy spikes in summer due to AC, transport dips in jul/aug
# all emission factors are based on real UAE stats from RTA and DEWA

import numpy as np
import pandas as pd
import os
from datetime import datetime, timedelta

np.random.seed(42)

START_DATE = datetime(2025, 1, 1)
DAYS = 365  # 1 year

# CO2 conversion factors
TRANSPORT_CO2_PER_KM = 0.21   # kg CO2/km (avg petrol car)
ENERGY_CO2_PER_KWH = 0.43     # kg CO2/kWh (UAE grid - DEWA)

# seasonal multipliers for the UAE
# energy peaks in summer (jun to sep) because of AC, transport dips slightly
ENERGY_SEASONAL = {
    1: 1.0, 2: 1.0, 3: 1.05, 4: 1.15, 5: 1.25,
    6: 1.40, 7: 1.40, 8: 1.40, 9: 1.35,
    10: 1.15, 11: 1.05, 12: 1.0
}
TRANSPORT_SEASONAL = {
    1: 1.0, 2: 1.0, 3: 1.0, 4: 1.0, 5: 1.0,
    6: 0.95, 7: 0.85, 8: 0.85, 9: 0.95,
    10: 1.0, 11: 1.0, 12: 1.0
}

#  User profiles 
USERS = {
    1: {
        "name": "Office Worker (Car Commuter)",
        "transport_km": 38.0,    # drives to work, slightly above avg
        "food_co2": 2.5,         # eats out often, more meat
        "energy_kwh": 22.0,      # bigger apartment, more AC
    },
    2: {
        "name": "University Student (Metro User)",
        "transport_km": 18.0,    # uses metro, shorter distances
        "food_co2": 1.7,         # eats at home more, less meat
        "energy_kwh": 14.0,      # shared flat, less AC
    },
}

records = []

for user_id, profile in USERS.items():
    print(f"Generating data for User {user_id}: {profile['name']}")

    for day_offset in range(DAYS):
        date = START_DATE + timedelta(days=day_offset)
        month = date.month
        dow = date.weekday()  # 0=Mon, 4=Fri, 5=Sat, 6=Sun

        # UAE weekend = Fri(4) + Sat(5)
        is_weekend = 1 if dow in [4, 5] else 0
        weekend_transport = 0.5 if is_weekend else 1.0

        #  Transport 
        transport_km = (
            profile["transport_km"]
            * TRANSPORT_SEASONAL[month]
            * weekend_transport
            * np.random.lognormal(0, 0.2)
        )
        transport_co2 = round(transport_km * TRANSPORT_CO2_PER_KM, 3)

        #  Food 
        food_weekend_boost = 1.2 if is_weekend else 1.0  # eating out
        food_co2 = round(
            profile["food_co2"] * food_weekend_boost * np.random.lognormal(0, 0.15), 3
        )

        #  Energy 
        energy_kwh = (
            profile["energy_kwh"]
            * ENERGY_SEASONAL[month]
            * np.random.lognormal(0, 0.12)
        )
        energy_co2 = round(energy_kwh * ENERGY_CO2_PER_KWH, 3)

        #  Total 
        total_co2 = round(transport_co2 + food_co2 + energy_co2, 3)

        records.append({
            "user_id": user_id,
            "date": date.strftime("%Y-%m-%d"),
            "day_of_week": dow,
            "month": month,
            "is_weekend": is_weekend,
            "transport_km": round(transport_km, 2),
            "transport_co2": transport_co2,
            "food_co2": food_co2,
            "energy_kwh": round(energy_kwh, 2),
            "energy_co2": energy_co2,
            "total_co2": total_co2,
        })

#  Save 
df = pd.DataFrame(records)

output_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
os.makedirs(output_dir, exist_ok=True)
output_path = os.path.join(output_dir, "year_training_data.csv")
df.to_csv(output_path, index=False)

print(f"\n  Generated {len(df)} rows for {len(USERS)} users over {DAYS} days")
print(f"  Saved to {output_path}")
print(f"\nSample (first 5 rows):")
print(df.head().to_string(index=False))
print(f"\nMonthly avg total_co2 (both users):")
for m, v in df.groupby("month")["total_co2"].mean().round(2).items():
    print(f"   Month {m:2d}: {v:.2f} kg/day")