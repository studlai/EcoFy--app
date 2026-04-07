# EcoFy - Gamified Carbon Tracking App

A gamified carbon-tracking mobile application for UAE residents that encourages sustainable habits through eco-challenges, AI-powered recommendations, and a token-based reward system.

## Project Structure

```
EcoFy--app/
├── mobile-app/EcoFy/       # React Native + Expo mobile application
│   └── src/
│       ├── screens/          21 app screens (onboarding, dashboard, challenges, etc.)
│       ├── components/       reusable UI components (arc gauge, modals, cards)
│       ├── navigation/       stack + bottom tab navigator
│       ├── services/         centralised API service layer (Axios)
│       ├── utils/            responsive scaling, async storage helpers
│       └── data/             quick actions and activity tips
│
├── backend/                  # Node.js + Express REST API
│   └── src/
│       ├── controllers/      auth, habit, community request handlers
│       ├── routes/           API route definitions (auth, habits, challenges, wallet, AI, community)
│       ├── middleware/       JWT authentication middleware
│       ├── utils/            carbon calculator, fraud detection, JWT helpers
│       ├── config/           PostgreSQL pool, ML service health check
│       ├── admin/            admin panel controllers, routes, and middleware
│       └── data/             carbon scores JSON lookup
│
├── ml-engine/                # Python Flask ML microservice
│   ├── app.py                Flask server with 6 prediction endpoints
│   └── src/
│       ├── recommendation_engine.py    personalised carbon reduction recommendations
│       ├── fraud_detection_model.py    Isolation Forest anomaly detection
│       ├── train_models.py             trains Random Forest classifier + Linear Regression
│       ├── train_year_predictor.py     trains 12 Ridge Regression models (monthly forecast)
│       ├── prepare_training_data.py    feature engineering and train/test split
│       ├── generate_synthetic_data.py  generates 500 users x 30 days training data
│       └── generate_year_training_data.py  generates 1-year UAE seasonal data
│
├── admin-panel/              # React.js admin dashboard
│   └── src/
│       ├── pages/            Dashboard, Users, Challenges, FraudAlerts, Analytics, Login
│       ├── components/       Sidebar, StatCard
│       └── services/         admin API service (Axios)
│
├── datasets/                 # public carbon footprint datasets (reference data)
│
└── AI_DOCUMENTATION.md       # AI tool usage documentation with full prompts
```

### What each part does

- **mobile-app** - the main user-facing app. users log daily habits (transport, food, energy), complete GPS-verified walking challenges across UAE landmarks, earn tokens, and get AI-powered recommendations to reduce their carbon footprint.
- **backend** - REST API that handles authentication (JWT), habit logging, carbon score calculations, challenge management, token wallet, community features (city leaderboards, posts), and fraud detection. talks to PostgreSQL for storage and the ML engine for predictions.
- **ml-engine** - Flask microservice running 4 trained ML models. provides carbon source classification (Random Forest), 7-day trend prediction (Linear Regression), 12-month forecast (Ridge Regression), fraud detection (Isolation Forest), and a keyword-based NLP text parser for custom habit logging.
- **admin-panel** - web dashboard for administrators to manage users (ban/suspend), create and edit challenges, review fraud alerts, and view platform analytics (user growth, carbon impact, city breakdowns).

## Code Authorship

### Code written by me

- All mobile app screens, components, and navigation (`mobile-app/EcoFy/src/`)
- API service layer and utility modules (`api.js`, `storage.js`, `responsive.js`)
- All backend controllers, routes, and middleware (`backend/src/`)
- Admin panel pages, components, and services (`admin-panel/src/`)
- Database schema design and configuration
- ML training scripts and data generation pipelines (`ml-engine/src/`)
- Flask server and endpoint logic (`ml-engine/app.py`)
- Carbon scores data compilation (`backend/src/data/carbon_scores.json`)
- Project setup, environment configuration, and integration between all four services

### Code developed with AI assistance (Claude)

AI was used as a coding assistant for specific algorithmic and mathematically complex sections. The overall architecture, design decisions, and majority of application code is my own work. Each AI-assisted section has an inline comment marking it, and the full prompts used are documented in [`AI_DOCUMENTATION.md`](AI_DOCUMENTATION.md).

The specific sections where AI assisted:

| File | What AI helped with |
|------|-------------------|
| `mobile-app/EcoFy/src/utils/responsive.js` | PixelRatio rounding for sub-pixel rendering |
| `mobile-app/EcoFy/src/components/CarbonArc.js` | Trigonometric dot positioning along an arc |
| `backend/src/utils/carbonCalculator.js` | UAE baseline comparison formulas and token capping |
| `backend/src/utils/fraudDetection.js` | Haversine distance formula (lines 429-447) |
| `ml-engine/src/fraud_detection_model.py` | Isolation Forest configuration and feature selection |
| `ml-engine/src/train_models.py` | Random Forest hyperparameter choices |
| `ml-engine/src/recommendation_engine.py` | Annual CO2 impact conversion formulas |

### Third-party libraries

All third-party code is installed via package managers (`npm` / `pip`) and listed in `package.json` and `requirements.txt` files. No third-party source code was copied into the repository.

**Mobile app:** Expo SDK 54, React Navigation 6, react-native-chart-kit, react-native-maps, expo-location, expo-camera, axios

**Backend:** Express.js 4, pg (node-postgres), jsonwebtoken, bcryptjs, geolib, helmet, multer, morgan

**ML engine:** Flask 2.3, scikit-learn 1.3, pandas 2.0, numpy 1.24, joblib

**Admin panel:** React 18, MUI (Material UI) 6, Recharts 2, React Router 6, axios

The admin panel was bootstrapped with Create React App. The mobile app was initialised with Expo CLI.

## How to Build and Run

### Prerequisites

- Node.js 18+
- Python 3.9+
- PostgreSQL 14+
- Expo CLI (`npm install -g expo-cli`)

### 1. Backend (start this first)

```bash
cd backend
npm install
```

Create a `.env` file in the `backend/` directory with the following variables:

```
DB_USER=postgres
DB_HOST=localhost
DB_NAME=ecofy_db
DB_PASSWORD=your_password
DB_PORT=5432
PORT=5002
JWT_ACCESS_SECRET=your_access_secret
JWT_REFRESH_SECRET=your_refresh_secret
NODE_ENV=development
```

Set up the PostgreSQL database:

```bash
# create the database in psql
psql -U postgres -c "CREATE DATABASE ecofy_db;"
```

Start the server:

```bash
npm run dev
# runs on http://localhost:5002
```

### 2. ML Engine

```bash
cd ml-engine
python -m venv venv
source venv/bin/activate        # on Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Train the models before running the server:

```bash
# generate training data
python src/generate_synthetic_data.py
python src/generate_year_training_data.py

# prepare features and split
python src/prepare_training_data.py

# train all models
python src/train_models.py
python src/train_year_predictor.py
python src/fraud_detection_model.py

# start the Flask server
python app.py
# runs on http://localhost:5000
```

### 3. Mobile App (React Native + Expo)

```bash
cd mobile-app/EcoFy
npm install
npx expo start -c
# press a for Android emulator, or scan QR code with Expo Go app
```

The mobile app auto-detects the backend IP using the Expo debugger host. Make sure the backend and ML engine are running before launching the app.

### 4. Admin Panel

```bash
cd admin-panel
npm install
npm start
# runs on http://localhost:3000
```

The admin panel connects to the backend API. Default login credentials for testing:

- Email: admin@ecofy.com
- Password: admin123

### Environment Variables Summary

| Variable | Where | Description |
|----------|-------|-------------|
| `DB_USER` | backend `.env` | PostgreSQL username |
| `DB_HOST` | backend `.env` | Database host (default: localhost) |
| `DB_NAME` | backend `.env` | Database name (default: ecofy_db) |
| `DB_PASSWORD` | backend `.env` | PostgreSQL password |
| `DB_PORT` | backend `.env` | PostgreSQL port (default: 5432) |
| `PORT` | backend `.env` | Backend server port (default: 5002) |
| `JWT_ACCESS_SECRET` | backend `.env` | Secret key for signing access tokens |
| `JWT_REFRESH_SECRET` | backend `.env` | Secret key for signing refresh tokens |
| `NODE_ENV` | backend `.env` | Environment mode (development/production) |

### Ports

| Service | Port |
|---------|------|
| Backend API | 5002 |
| ML Engine | 5000 |
| Admin Panel | 3000 |
| Mobile App (Expo) | 19000 / 8081 |

## Dataset Instructions

### Public datasets

The `datasets/` folder contains public carbon footprint CSVs and JSON files used as reference data for emission factors and city rankings. These are included in the repository.

### Regenerating synthetic training data

The ML models are trained on synthetic data that simulates realistic UAE user behaviour. To regenerate the datasets and retrain from scratch:

```bash
cd ml-engine

# step 1: generate 500 synthetic users with 30 days of habit data each
python src/generate_synthetic_data.py
# outputs: datasets/synthetic_habits.csv

# step 2: generate 1-year seasonal data for year predictor training
python src/generate_year_training_data.py
# outputs: year_training_data.csv (used by train_year_predictor.py)

# step 3: generate 500 synthetic user profiles
python generate_synthetic_users.py
# outputs: datasets/synthetic_users.csv, datasets/synthetic_users_habits.json

# step 4: feature engineering and train/test split
python src/prepare_training_data.py
# outputs: processed CSVs in ml-engine/data/

# step 5: train all models
python src/train_models.py          # Random Forest classifier + Linear Regression
python src/train_year_predictor.py  # 12 Ridge Regression models (one per month)
python src/fraud_detection_model.py # Isolation Forest anomaly detector

# step 6 (optional): evaluate the classifier
python evaluate_classifier.py
# prints accuracy, classification report, and naive baseline comparison
```

After training, model files (`.joblib`) are saved in `ml-engine/models/` and loaded automatically when `app.py` starts.

## AI Usage Documentation

AI tools were used in this project in accordance with AIAS Level 3 (AI Collaboration). The AI tool used was Claude by Anthropic.

- **Inline comments**: source files that contain AI-assisted code have comments marking the specific sections (tagged with `// AI-assisted:` or `# AI-assisted:`)
- **Full prompt log**: every AI interaction is documented with the exact prompt used, what the AI helped with, and what was my own work, in [`AI_DOCUMENTATION.md`](AI_DOCUMENTATION.md)
- **Code comments**: all source files across the four codebases have file-level header comments and inline comments explaining the logic, written as part of the documentation process

All AI-assisted code was reviewed, tested, and adapted to fit the project requirements. The AI was used as a tool for specific technical problems, not for generating the application structure or design.

## Test Accounts

| Role | Email | Password |
|------|-------|----------|
| User | newuser789@ecofy.com | user123 |
| Admin | admin@ecofy.com | admin123 |
