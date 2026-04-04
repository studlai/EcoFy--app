import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import os

# Set style
sns.set_style('whitegrid')
plt.rcParams['figure.figsize'] = (12, 6)

print("=" * 60)
print("ECOFY ML - DATA EXPLORATION")
print("=" * 60)

# Use os.path.join for proper path handling
data_path = os.path.join('data', 'synthetic_user_habits.csv')
print(f"\nLoading data from: {data_path}")

# Check if file exists
if not os.path.exists(data_path):
    print(f"\nERROR: File not found!")
    print(f"Please run the data generator first:")
    print(f"  python src\\generate_synthetic_data.py")
    exit(1)

# Load dataset
df = pd.read_csv(data_path)

print(f"\nDataset shape: {df.shape}")
print(f"Columns: {list(df.columns)}")

# Basic statistics
print("\n" + "=" * 60)
print("BASIC STATISTICS")
print("=" * 60)
print(df.describe())

# Check for missing values
print("\n" + "=" * 60)
print("MISSING VALUES")
print("=" * 60)
print(df.isnull().sum())

# Distribution of target variable
print("\n" + "=" * 60)
print("TARGET VARIABLE DISTRIBUTION")
print("=" * 60)
target_dist = df['top_carbon_source'].value_counts(normalize=True) * 100
print(target_dist)

# Carbon averages by transport mode
print("\n" + "=" * 60)
print("AVERAGE CARBON BY TRANSPORT MODE")
print("=" * 60)
transport_carbon = df.groupby('daily_transport_mode')['transport_carbon'].mean().sort_values(ascending=False)
print(transport_carbon)

# Carbon averages by meal type
print("\n" + "=" * 60)
print("AVERAGE CARBON BY MEAL TYPE")
print("=" * 60)
meal_carbon = df.groupby('daily_meals_type')['food_carbon'].mean().sort_values(ascending=False)
print(meal_carbon)

# Carbon averages by city
print("\n" + "=" * 60)
print("AVERAGE TOTAL CARBON BY CITY")
print("=" * 60)
city_carbon = df.groupby('city')['total_daily_carbon'].mean().sort_values(ascending=False)
print(city_carbon)

# Lifestyle type analysis
print("\n" + "=" * 60)
print("AVERAGE CARBON BY LIFESTYLE TYPE")
print("=" * 60)
lifestyle_carbon = df.groupby('lifestyle_type')['total_daily_carbon'].mean().sort_values(ascending=False)
print(lifestyle_carbon)

print("\n" + "=" * 60)
print("DATA EXPLORATION COMPLETE")
print("=" * 60)