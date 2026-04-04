EcoFy Datasets

This folder contains all datasets used for the EcoFy sustainability app.

### Files

### JSON Datasets (Created)

1. **carbon_scores.json** Carbon emission scores for all activities
2. **uae_energy_consumption.json** UAE energy patterns and smart timing
3. **uae_challenge_locations.json** 30 locations across UAE cities
4. **global_city_carbon_rankings.json** Global city comparison data
5. **synthetic_users_habits.json** 500 users with 30 days of habits (GENERATED)

### CSV Datasets (kaggle Collection)

6. **IoT_Carbon_Footprint_Dataset.csv** 10,000 energy usage records
7. **Agriculture_Product_CarbonFootPrint.csv** 113 food items
8. **Diary_CarbonFootPrint.csv** 24 dairy products
9. **Fish_CarbonFootPrint.csv** 55 seafood items
10. **Meats_CarbonFootPrint.csv** 22 meat products
11. **Processed_Agri_Product_CarbonFootPrint.csv** 100 processed foods

## Total Data

- **Users** 500 synthetic users
- **Habit Records** 75,000
- **Food Items** 314
- **Locations** 30
- **Cities** 80+ global rankings

## How Data is Used

### In Backend API

```javascript
const carbonData = require("./datasets/carbon_scores.json");
const busEmission = carbonData.transportation.bus.carbon_per_km;
```

### In Mobile App

Fetched via API endpoints
Used for calculations
Displayed in UI

## Generation Script

Run `python ml-engine/generate_synthetic_users.py` to regenerate synthetic data.
