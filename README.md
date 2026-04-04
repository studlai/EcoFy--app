# EcoFy: Gamified Sustainability App

A gamified carbon-tracking mobile application for UAE residents that encourages sustainable habits through eco-challenges, AI-powered recommendations, and a token-based reward system.

## Archive Structure

````
EcoFy--app/
├── mobile-app/EcoFy/       React Native + Expo mobile application
│   └── src/
│       ├── screens/         18 app screens (onboarding, dashboard, challenges, etc.)
│       ├── components/      8 reusable UI components
│       ├── navigation/      App navigator (stack + bottom tabs)
│       ├── services/        API service layer (Axios)
│       └── utils/           Responsive scaling, async storage helpers
├── backend/                 Node.js + Express REST API
│   └── src/
│       ├── controllers/     Auth, habit, community controllers
│       ├── routes/          API routes (auth, habits, challenges, wallet, AI, admin)
│       ├── middleware/      JWT authentication middleware
│       ├── utils/           Carbon calculator, fraud detection, JWT helpers
│       ├── config/          Database config (PostgreSQL)
│       ├── admin/           Admin-specific logic
│       └── data/            Carbon scores JSON data
├── ml-engine/               Python Flask ML service
│   └── src/
│       ├── recommendation_engine.py   Personalised carbon reduction recommendations
│       ├── fraud_detection_model.py   Isolation Forest anomaly detection
│       ├── train_models.py            Model training pipeline
│       ├── train_year_predictor.py    Yearly carbon trend predictor
│       └── generate_*.py             Synthetic data generators
├── admin-panel/             React.js admin dashboard
│   └── src/
│       ├── pages/           Dashboard, Users, Challenges, FraudAlerts, Analytics, Login
│       ├── components/      Sidebar, StatCard
│       └── services/        Admin API service
├── datasets/                Public carbon footprint datasets (see Dependencies below)
└── AI_DOCUMENTATION.md      AI tool usage documentation (prompts and attribution)


## How to Build and Run

### Prerequisites

Node.js 18+
python 3.9+
PostgreSQL 14+

### 1. Mobile App (React Native + Expo)

```bash
cd mobile-app/EcoFy
npm install
npx expo start -c
# Press w to open in browser at http://localhost:19006
````

### 2. Backend (Node.js + Express)

```bash
cd backend
npm install
# Create .env file with database credentials (see .env.example)
npm run dev
# Runs on http://localhost:5001
```

Required environment variables:
`DATABASE_URL` :PostgreSQL connection string
`JWT_ACCESS_SECRET` : Secret for access tokens
`JWT_REFRESH_SECRET` : Secret for refresh tokens

### 3. ML Engine (Python Flask)

```bash
cd ml-engine
python -m venv venv
source venv/bin/activate   # On Windows: venv\Scripts\activate
pip install -r requirements.txt

# Train models first
python src/train_models.py
python src/fraud_detection_model.py

# Run the Flask server
python app.py
# Runs on http://localhost:5000
```

### 4. Admin Panel (React.js)

```bash
cd admin-panel
npm install
npm start
# Runs on http://localhost:3000
```

## Dependencies and External Libraries

### Mobile App

Expo SDK 54 : React Native framework
React Navigation 6 : Screen navigation (stack + bottom tabs)
react-native-chart-kit : Carbon tracking charts
react-native-maps : Challenge location maps
expo-location : GPS for challenge verification
expo-camera / expo-image-picker : Photo verification
axios : HTTP client

### Backend

Express.js 4 : Web framework
pg (node-postgres) : PostgreSQL client
jsonwebtoken : JWT authentication
bcryptjs : Password hashing
geolib : Geospatial distance calculations
helmet : HTTP security headers
multer : File upload handling

### ML Engine

Flask 2.3 : Web framework
scikit-learn 1.3 : ML models (Random Forest, Isolation Forest, Linear Regression)
pandas 2.0 : Data manipulation
numpy 1.24 : Numerical computation
joblib : Model serialisation

### Datasets

The following public datasets were used as reference data. They are listed in `.gitignore` to keep the archive small:
Agriculture, Dairy, Fish, Meats, Processed Agriculture Product carbon footprint CSVs
IoT Carbon Footprint Dataset
Global city carbon rankings JSON
UAE energy consumption JSON
UAE challenge location data

These can be regenerated using `ml-engine/src/generate_synthetic_data.py` and `ml-engine/generate_synthetic_users.py`.

## Code Authorship

### Code written by me

All mobile app screens (`mobile-app/EcoFy/src/screens/`)
App navigation setup (`AppNavigator.js`)
API service layer (`mobile-app/EcoFy/src/services/api.js`)
Async storage utility (`mobile-app/EcoFy/src/utils/storage.js`)
Backend controllers (`authController.js`, `habitController.js`, `communityController.js`)
Backend route definitions (all files in `backend/src/routes/`)
JWT utility and auth middleware (`backend/src/utils/jwt.js`, `backend/src/middleware/auth.js`)
Admin panel pages and components (`admin-panel/src/`)
Database schema and configuration (`backend/src/config/`)
Carbon scores data compilation (`backend/src/data/carbon_scores.json`)
Project setup, configuration files, and environment management

### Code developed with AI assistance (Claude Code)

AI was used as a coding assistant for specific algorithmic and mathematically complex parts. The overall design, architecture, and majority of code is my own work. Each AI-assisted section has an inline comment, and full prompts are documented in [`AI_DOCUMENTATION.md`](AI_DOCUMENTATION.md).

Responsive scaling (`mobile-app/EcoFy/src/utils/responsive.js`) - PixelRatio rounding approach for sub-pixel issues
CarbonArc component (`mobile-app/EcoFy/src/components/CarbonArc.js`) Trigonometric dot positioning along an arc
Carbon calculator (`backend/src/utils/carbonCalculator.js`) UAE baseline comparison formulas and token capping
Fraud detection (`backend/src/utils/fraudDetection.js`) Haversine distance formula (lines 429-447)
ML fraud model (`ml-engine/src/fraud_detection_model.py`) Isolation Forest configuration and feature selection
ML training pipeline (`ml-engine/src/train_models.py`) Random Forest hyperparameter choices
Recommendation engine (`ml-engine/src/recommendation_engine.py`) Annual CO2 impact conversion formulas

### Third-party code

Admin panel was bootstrapped with [Create React App](https://github.com/facebook/create-react-app)
Mobile app was initialised with [Expo](https://expo.dev)
All other third-party code is installed via npm/pip as listed in `package.json` and `requirements.txt`

## AI Usage Documentation

AI tools were used in this project in accordance with AIAS Level 3 (AI Collaboration). The AI tool used was Claude Code by Anthropic.

Inline comments in source files mark AI-assisted sections with `// AI-assisted:` or `# AI-assisted:` tags
Full prompts for each piece of AI-assisted code are documented in [`AI_DOCUMENTATION.md`](AI_DOCUMENTATION.md)
All AI-assisted code was reviewed, tested, and adapted to fit the project requirements

## Test Account

Email: newuser789@ecofy.com
Password: user123
