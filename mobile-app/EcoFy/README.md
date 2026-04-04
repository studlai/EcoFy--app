## Installation

- Node.js 18+
- npm or yarn
- Backend server running on `http://localhost:5001`
- PostgreSQL database running

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Start the Expo dev server
npx expo start -c

# 3. Open in browser (press w) or scan QR code with Expo Go app
# Browser: http://localhost:19006
```

If the backend URL is different, update it in `src/services/api.js`.

## User Guide

### Onboarding (First Launch)

1. Welcome Screen: Tap "Get Started"
2. City Selection: Pick your UAE city (Abu Dhabi, Dubai, Sharjah, etc.)
3. Dietary Preference: Select your diet type (meat-eater, vegetarian, vegan, etc.)
4. User Type: Choose your profile (student, professional, family, etc.)
5. Location Permission: Allow GPS for challenge verification
6. Sign Up / Login: Create an account or log in with existing credentials

### Dashboard

The main screen after login. Shows:

- Carbon Arc Gauge: Today's carbon score visualised as a segmented arc
- Daily Carbon Summary: Total emitted vs saved (kg CO2)
- Quick Log: Tap the "+" button to log a habit quickly using natural language (e.g. "took the bus 5km", "had a vegan lunch")
- AI Recommendations: Personalised tips based on your habit patterns

### Logging Habits

Two ways to log:

1. Quick Log (NLP): Tap "+" on the dashboard, type a sentence describing your activity. The app parses it and calculates carbon impact automatically.
2. Custom Habit: Navigate to Custom Habit screen for manual entry with specific category, activity, distance/quantity.

Each logged habit earns tokens based on carbon saved. Green habits earn bonus tokens (capped at 10 to prevent gaming).

### Eco Challenges

- Browse available challenges from the Challenges tab
- Join challenges that match your goals
- Some challenges require GPS verification (you must be at the challenge location)
- Completing challenges earns extra tokens

### Carbon Charts

- Weekly Chart: View your carbon emissions over the past 7 days
- Carbon Future: See predicted carbon trend for the next 7 days based on ML analysis

### Marketplace

Redeem earned tokens for rewards in the marketplace (eco-friendly products, discounts, etc.).

### Explore / Community

Browse what other users are doing, see community stats and achievements.

### Profile

View your stats, edit preferences, and manage your account.

## Test Account

- Email: newuser789@ecofy.com
- Password: user123

## Troubleshooting

- Can't connect to backend? Check `src/services/api.js` and update `API_BASE_URL`
- Blank screen? Run `npx expo start -c` to clear cache
- Module not found? Run `npm install`
- Location not working in browser? GPS features require a physical device or emulator
