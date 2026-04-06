# recommendation_engine.py
# standalone recommendation engine that uses the trained classifier + trend predictor
# analyzes 14 days of user habits then generates personalized carbon reduction tips
# for transport, food and energy categories with real impact numbers
#
# AI-assisted (Claude): helped with the impact calculation formulas (kg CO2/year conversions)
# Prompt: "I'm generating personalised recommendations based on user habit analysis. How do I calculate
#          annual CO2 impact for switching transport modes or reducing meat meals, using standard emission factors?"
import pandas as pd
import numpy as np
import joblib
import json
import os
from datetime import datetime, timedelta

class RecommendationEngine:
    """generates personalized carbon reduction recommendations
    loads the trained classifier and trend predictor on init"""

    def __init__(self):
        """load all the pkl models and the emission factor lookup tables"""
        print("Initializing Recommendation Engine...")
        
        # Load models
        self.classifier = joblib.load(os.path.join('models', 'carbon_source_classifier.pkl'))
        self.trend_predictor = joblib.load(os.path.join('models', 'trend_predictor.pkl'))
        self.label_encoders = joblib.load(os.path.join('models', 'label_encoders.pkl'))
        self.scaler = joblib.load(os.path.join('models', 'scaler.pkl'))
        
        # Load feature info
        with open(os.path.join('data', 'feature_info.json'), 'r') as f:
            self.feature_info = json.load(f)
        
        print(" Models loaded successfully")
        
        # carbon emission factors in kg CO2
        # these are standard values used to calculate annual impact of switching habits
        self.emission_factors = {
            'transport': {
                'car': 2.5,      # per 10km
                'taxi': 3.0,
                'bus': 0.8,
                'metro': 0.5,
                'bike': 0.0,
                'walk': 0.0
            },
            'food': {
                'meat': 7.0,     # per meal
                'vegetarian': 1.5,
                'vegan': 1.0
            },
            'energy': {
                'grid': 0.5      # per kWh
            }
        }
    
    def analyze_user_habits(self, user_habits_df):
        """breaks down 14 days of habits into transport/food/energy stats
        this analysis is what drives which recommendations get generated"""
        analysis = {}
        
        # Transport analysis
        transport_counts = user_habits_df['daily_transport_mode'].value_counts()
        analysis['primary_transport'] = transport_counts.index[0]
        analysis['transport_frequency'] = transport_counts.to_dict()
        analysis['avg_distance_km'] = user_habits_df['daily_distance_km'].mean()
        analysis['car_days'] = transport_counts.get('car', 0)
        
        # Food analysis
        meal_counts = user_habits_df['daily_meals_type'].value_counts()
        analysis['primary_diet'] = meal_counts.index[0]
        analysis['meal_frequency'] = meal_counts.to_dict()
        analysis['meat_meals'] = meal_counts.get('meat', 0) * 3  # 3 meals/day
        
        # Energy analysis
        analysis['avg_energy_kwh'] = user_habits_df['energy_usage_kwh'].mean()
        analysis['max_energy_kwh'] = user_habits_df['energy_usage_kwh'].max()
        
        # Carbon totals
        analysis['total_carbon'] = {
            'transport': user_habits_df['transport_carbon'].sum(),
            'food': user_habits_df['food_carbon'].sum(),
            'energy': user_habits_df['energy_carbon'].sum()
        }
        
        analysis['avg_daily_carbon'] = user_habits_df['total_daily_carbon'].mean()
        
        return analysis
    
    def predict_top_carbon_source(self, user_habits_df):
        """runs the random forest classifier on the most recent day of data
        to predict which category contributes the most to emissions"""
        latest_habits = user_habits_df.iloc[-1]

        # features need to be in the exact same order as during training
        feature_dict = {}
        
        # Encode categorical features
        for cat_feature in self.feature_info['categorical_features']:
            value = latest_habits[cat_feature]
            encoded = self.label_encoders[cat_feature].transform([value])[0]
            feature_dict[f'{cat_feature}_encoded'] = encoded
        
        # Add numerical features
        for num_feature in self.feature_info['numerical_features']:
            feature_dict[num_feature] = latest_habits[num_feature]
        
        # Add boolean features
        for bool_feature in self.feature_info['boolean_features']:
            feature_dict[bool_feature] = latest_habits[bool_feature]
        
        # Create DataFrame with proper column names (this fixes the warning)
        features_df = pd.DataFrame([feature_dict])
        
        # Scale numerical features
        num_features_list = self.feature_info['numerical_features']
        features_df[num_features_list] = self.scaler.transform(features_df[num_features_list])
        
        # Predict
        prediction = self.classifier.predict(features_df)[0]
        top_source = self.label_encoders['target'].inverse_transform([prediction])[0]
        
        return top_source
    
    def generate_transport_recommendations(self, analysis):
        """transport tips based on how often they drive and avg distance
        suggests public transport, carpooling or biking depending on the situation"""
        recommendations = []
        
        car_days = analysis['car_days']
        avg_distance = analysis['avg_distance_km']
        
        if car_days > 7:
            # Recommend public transport
            car_emission = self.emission_factors['transport']['car']
            bus_emission = self.emission_factors['transport']['bus']
            
            # Calculate impact: switching 2 days/week for a year
            weekly_distance = avg_distance * 2
            yearly_weeks = 52
            impact_kg = (car_emission - bus_emission) * (weekly_distance / 10) * yearly_weeks
            
            recommendations.append({
                'title': 'Switch to Public Transport 2x/week',
                'category': 'transport',
                'description': f'You drive {avg_distance:.1f}km daily on average. Taking the bus just 2 days per week would save {impact_kg:.1f}kg CO2 annually - equivalent to planting {int(impact_kg/21)} trees!',
                'impact_kg_per_year': round(impact_kg, 2),
                'feasibility_score': 80,
                'specific_action': 'Start with Metro Mondays - take public transport every Monday',
                'difficulty': 'Easy',
                'time_commitment': '15 extra minutes per commute'
            })
        
        if car_days > 10:
            # Recommend carpooling
            impact_kg = car_emission * (avg_distance / 10) * 2 * 52 / 2  # Half emissions if carpooling
            
            recommendations.append({
                'title': 'Try Carpooling 2x/week',
                'category': 'transport',
                'description': f'Sharing rides twice a week could save {impact_kg:.1f}kg CO2/year and reduce your fuel costs by 50% on those days.',
                'impact_kg_per_year': round(impact_kg, 2),
                'feasibility_score': 70,
                'specific_action': 'Check if coworkers live nearby and propose carpooling',
                'difficulty': 'Medium',
                'time_commitment': '5 minutes to coordinate'
            })
        
        if avg_distance < 5:
            # Recommend biking
            impact_kg = car_emission * (avg_distance / 10) * 5 * 52  # 5 days/week
            
            recommendations.append({
                'title': 'Bike for Short Trips',
                'category': 'transport',
                'description': f'Your average trip is only {avg_distance:.1f}km - perfect for cycling! Biking 5 days/week would save {impact_kg:.1f}kg CO2/year and improve your health.',
                'impact_kg_per_year': round(impact_kg, 2),
                'feasibility_score': 60,
                'specific_action': 'Start with weekend errands, then add weekday trips',
                'difficulty': 'Medium',
                'time_commitment': 'Same or less than driving'
            })
        
        return recommendations
    
    def generate_food_recommendations(self, analysis):
        """food tips, mainly about reducing meat consumption
        thresholds are based on 14 day counts (20+ meals = frequent meat eater)"""
        recommendations = []
        
        meat_meals = analysis['meat_meals']
        
        if meat_meals > 20:  # More than 20 meat meals in 14 days
            meat_emission = self.emission_factors['food']['meat']
            veg_emission = self.emission_factors['food']['vegetarian']
            
            # Meatless Mondays (52 Mondays = 156 meals)
            impact_kg = (meat_emission - veg_emission) * 156
            
            recommendations.append({
                'title': 'Try Meatless Mondays',
                'category': 'food',
                'description': f'Replacing just 3 meat meals every Monday would save {impact_kg:.1f}kg CO2/year. That\'s like taking 1,200km off your car!',
                'impact_kg_per_year': round(impact_kg, 2),
                'feasibility_score': 85,
                'specific_action': 'Visit "The Green Kitchen" (vegetarian restaurant near you) this Monday',
                'difficulty': 'Easy',
                'time_commitment': 'No extra time needed'
            })
        
        if meat_meals > 30:  # Heavy meat consumption
            # Suggest reducing portions
            impact_kg = (meat_emission - veg_emission) * 2 * 365 / 2  # Half portion = half emissions
            
            recommendations.append({
                'title': 'Reduce Meat Portion Sizes',
                'category': 'food',
                'description': f'Cutting meat portions in half at 2 meals/week would save {impact_kg:.1f}kg CO2/year without giving up meat entirely.',
                'impact_kg_per_year': round(impact_kg, 2),
                'feasibility_score': 90,
                'specific_action': 'Make vegetables the main dish, meat the side dish',
                'difficulty': 'Very Easy',
                'time_commitment': 'None - just change portions'
            })
        
        # Recommend plant-based proteins
        if analysis['primary_diet'] == 'meat':
            meat_emission = self.emission_factors['food']['meat']
            vegan_emission = self.emission_factors['food']['vegan']
            
            impact_kg = (meat_emission - vegan_emission) * 4 * 52  # 4 meals/week
            
            recommendations.append({
                'title': 'Add Plant-Based Proteins 4x/week',
                'category': 'food',
                'description': f'Try chickpeas, lentils, or tofu in 4 meals per week. You\'ll save {impact_kg:.1f}kg CO2/year and discover delicious new recipes!',
                'impact_kg_per_year': round(impact_kg, 2),
                'feasibility_score': 75,
                'specific_action': 'Start with one recipe: Chickpea Curry (recipe link in app)',
                'difficulty': 'Easy',
                'time_commitment': '30 minutes to try new recipe'
            })
        
        return recommendations
    
    def generate_energy_recommendations(self, analysis):
        """energy tips focused on AC usage and LED bulbs
        UAE average household uses 30 to 50 kWh per day"""
        recommendations = []
        
        avg_energy = analysis['avg_energy_kwh']
        max_energy = analysis['max_energy_kwh']
        
        # emission factor
        grid_emission = self.emission_factors['energy']['grid']
        
        # UAE average is 30-50 kWh/day
        if avg_energy > 50:
            # High energy user
            
            # Reduce AC by 2°C
            ac_savings_kwh = avg_energy * 0.15  # AC is ~60% of usage, 2°C = 15% reduction
            impact_kg = ac_savings_kwh * grid_emission * 365
            
            recommendations.append({
                'title': 'Optimize AC Temperature (+2°C)',
                'category': 'energy',
                'description': f'Setting your AC to 24°C instead of 22°C could save {ac_savings_kwh:.1f} kWh/day ({impact_kg:.1f}kg CO2/year) and reduce electricity bills by ~15%.',
                'impact_kg_per_year': round(impact_kg, 2),
                'feasibility_score': 95,
                'specific_action': 'Adjust your AC thermostat to 24°C today',
                'difficulty': 'Very Easy',
                'time_commitment': '2 minutes'
            })
        
        if avg_energy > 40:
            # Recommend off-peak usage
            peak_savings_kwh = avg_energy * 0.10
            impact_kg = peak_savings_kwh * grid_emission * 365
            
            recommendations.append({
                'title': 'Shift to Off-Peak Hours',
                'category': 'energy',
                'description': f'Running dishwasher/laundry after 9 PM (when grid is cleaner) saves {impact_kg:.1f}kg CO2/year and reduces peak demand.',
                'impact_kg_per_year': round(impact_kg, 2),
                'feasibility_score': 80,
                'specific_action': 'Set a reminder to run appliances after 9 PM',
                'difficulty': 'Easy',
                'time_commitment': 'Just change timing'
            })
        
        # LED recommendation (for all users)
        led_savings_kwh = 5  # Average 5 kWh/day from LED switch
        impact_kg = led_savings_kwh * grid_emission * 365
        
        recommendations.append({
            'title': 'Switch to LED Bulbs',
            'category': 'energy',
            'description': f'LED bulbs use 75% less energy than traditional bulbs. Switching all bulbs saves {impact_kg:.1f}kg CO2/year and pays for itself in 6 months.',
            'impact_kg_per_year': round(impact_kg, 2),
            'feasibility_score': 70,
            'specific_action': 'Replace your 5 most-used bulbs with LEDs this weekend',
            'difficulty': 'Easy',
            'time_commitment': '1 hour one-time'
        })
        
        return recommendations
    
    def generate_recommendations(self, user_id, user_habits_df):
        """main method that ties everything together
        analyzes habits, predicts top source, generates recs, returns top 3"""

        print(f"\nGenerating recommendations for User {user_id}...")

        # step 1: analyze the habit patterns
        analysis = self.analyze_user_habits(user_habits_df)
        print(f" Analyzed {len(user_habits_df)} days of habits")

        # step 2: use the classifier to find their biggest emission category
        top_source = self.predict_top_carbon_source(user_habits_df)
        print(f" Top carbon source: {top_source}")

        # step 3: generate recs for the top source + any category over 100kg
        all_recommendations = []

        if top_source == 'transport' or analysis['total_carbon']['transport'] > 100:
            all_recommendations.extend(self.generate_transport_recommendations(analysis))
        
        if top_source == 'food' or analysis['total_carbon']['food'] > 100:
            all_recommendations.extend(self.generate_food_recommendations(analysis))
        
        if top_source == 'energy' or analysis['total_carbon']['energy'] > 100:
            all_recommendations.extend(self.generate_energy_recommendations(analysis))
        
        # sort by biggest impact first and only return the top 3
        all_recommendations.sort(key=lambda x: x['impact_kg_per_year'], reverse=True)

        top_3 = all_recommendations[:3]
        
        print(f" Generated {len(all_recommendations)} recommendations, returning top 3")
        
        return {
            'user_id': user_id,
            'analysis_period': f"{len(user_habits_df)} days",
            'top_carbon_source': top_source,
            'analysis': analysis,
            'recommendations': top_3
        }


def main():
    """test the recommendation engine"""
    print("testing recommendation engine")
    
    # Initialize engine
    engine = RecommendationEngine()
    
    # Load synthetic data
    print("\nLoading test user data...")
    df = pd.read_csv(os.path.join('data', 'synthetic_user_habits.csv'))
    
    # Test with first 3 users
    test_users = [1, 2, 3]
    
    for user_id in test_users:
        # Get user's last 14 days
        user_data = df[df['user_id'] == user_id].tail(14)
        
        if len(user_data) >= 14:
            # Generate recommendations
            result = engine.generate_recommendations(user_id, user_data)
            
            # display results
            print(f"\n--- user {user_id} recommendations ---")
            print(f"\nTop Carbon Source: {result['top_carbon_source'].upper()}")
            print(f"Average Daily Carbon: {result['analysis']['avg_daily_carbon']:.2f} kg CO2")
            
            print("\n TOP 3 RECOMMENDATIONS:")
            for i, rec in enumerate(result['recommendations'], 1):
                print(f"\n{i}. {rec['title']}")
                print(f"   Category: {rec['category'].upper()}")
                print(f"   Impact: {rec['impact_kg_per_year']:.1f} kg CO2/year")
                print(f"   Difficulty: {rec['difficulty']}")
                print(f"   {rec['description']}")
                print(f"    Action: {rec['specific_action']}")
    
    print("\ndone")


if __name__ == "__main__":
    main()