# AI Usage Documentation

## AI Tool Used

Claude used for specific technical tasks during development.

## How AI Was Used

AI was used at AIAS Level 3 (AI Collaboration) for specific algorithmic and technically complex tasks. The majority of the application code (screens, navigation, controllers, routes, UI components, API services) was written by me. AI was consulted for:

Mathematical formulas (trigonometry, Haversine distance, scaling calculations)
ML model configuration (hyperparameter selection, pipeline structure)
Domain-specific calculations (carbon emission factors, impact formulas)

All AI-generated code was reviewed, tested, and adapted to fit the project's requirements. Inline comments in source files mark each AI-assisted section.

## Documented Prompts

### 1. Responsive Scaling Utility

File: `mobile-app/EcoFy/src/utils/responsive.js`

What I needed: I had the basic width/height ratio scaling working but was getting blurry elements on some Android devices due to sub-pixel values.

Prompt:

> I'm building a scaling utility for my React Native app targeting 390x844 base design. How can I use PixelRatio to avoid sub-pixel rendering issues in the scale functions?

What AI helped with: Wrapping the scale output in `PixelRatio.roundToNearestPixel()` and combining it with `Math.round()` for crisp rendering. I already had the ratio-based approach; AI refined the pixel-snapping.

### 2. CarbonArc Component (Segmented Arc Gauge)

File: `mobile-app/EcoFy/src/components/CarbonArc.js`

What I needed: A circular progress indicator made of small dots arranged in an arc, where filled dots represent the user's carbon score.

Prompt:

> I want to render 30 small dots arranged in a 240-degree arc to show a progress gauge. How do I calculate x,y positions using cos/sin from a start angle?

What AI helped with: The trigonometric formula for positioning each dot (`Math.cos(rad) * radius`, `Math.sin(rad) * radius`) and converting degree offsets to radians. The component design, styling, and integration were my own.

### 3. Carbon Calculator - Savings Formulas

File: `backend/src/utils/carbonCalculator.js`

What I needed: I had the carbon scores JSON data and the basic lookup structure. I needed help getting the savings calculation right, especially the UAE baseline comparison for food.

Prompt:

> I have carbon_per_km and carbon_per_kg values in a JSON lookup. How should I calculate savings vs UAE average for food (2.5 kg CO2 per 300g meal) and cap the token rewards to prevent gaming?

What AI helped with: The formula for normalising food carbon savings against the UAE average meal weight, and the token capping logic (`Math.min(9, Math.floor(carbonSaved))` to prevent abuse). The class structure, category handling, and zone thresholds were my design.

### 4. Haversine Distance Formula

File: `backend/src/utils/fraudDetection.js` (lines 429-447)

What I needed: Distance calculation between GPS coordinates for the impossible travel check in fraud detection.

Prompt:

> How do I implement the Haversine formula in JS to get distance in km between two lat/lng points?

What AI helped with: The standard Haversine implementation. This is a well-known mathematical formula. The fraud detection rules, scoring thresholds, alert system, and database queries were all written by me.

### 5. Fraud Detection ML Model

File: `ml-engine/src/fraud_detection_model.py`

What I needed: I wanted to use anomaly detection for identifying suspicious user behaviour. I knew Isolation Forest was suitable but needed guidance on feature engineering and configuration.

Prompt:

> I want to detect fraudulent user activity (rapid logging, impossible travel, duplicate photos). What features should I extract and how do I configure Isolation Forest contamination for ~5% fraud rate?

What AI helped with: Suggesting the 8 features to extract (habits_per_hour, distance_variance, duplicate_photo_ratio, etc.), setting `contamination=0.05`, and the feature scaling approach. The fraud reason identification thresholds, alert creation logic, and integration with the backend were my own work.

### 6. ML Training Pipeline

File: `ml-engine/src/train_models.py`

What I needed: I had prepared training data and knew I wanted Random Forest for classification. Needed help choosing sensible hyperparameters and structuring the evaluation.

Prompt:

> I have user habit CSV data with categorical + numerical features. How should I set up a Random Forest classifier for predicting top carbon source, and what depth/estimators work well?

What AI helped with: Recommending `n_estimators=100, max_depth=15, min_samples_split=5` as a starting configuration, and the evaluation structure (accuracy, classification report, feature importance). The data preparation, model saving, and training summary output were my own.

### 7. Recommendation Engine - Impact Calculations

File: `ml-engine/src/recommendation_engine.py`

What I needed: I had the recommendation categories and user analysis working. Needed help converting habit changes into annual CO2 impact numbers.

Prompt:

> I'm generating personalised recommendations based on user habit analysis. How do I calculate annual CO2 impact for switching transport modes or reducing meat meals, using standard emission factors?

What AI helped with: The annual impact formulas (e.g., `(car_emission - bus_emission) * (weekly_distance / 10) * 52` for transport switching) and standard emission factor values. The recommendation structure, user analysis, ML classifier integration, and sorting/ranking logic were my own design.
