# EcoFy Admin Panel

React.js web dashboard for managing the EcoFy platform. Bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Setup

```bash
npm install
npm start
# Runs on http://localhost:3000
```

Requires the backend server running on `http://localhost:5001`.

## Pages

| Page | Description |
| Login | Admin authentication |
| Dashboard | Overview stats (users, habits logged, carbon saved, active challenges) |
| Users | User management (view, flag, suspend, ban accounts) |
| Challenges | Create and manage eco-challenges |
| Fraud Alerts | Review flagged suspicious activity |
| Analytics | Platform-wide carbon tracking analytics |

## Project Structure

```
src/
  pages/          Dashboard, Users, Challenges, FraudAlerts, Analytics, Login
  components/     Sidebar, StatCard
  services/       Admin API service (Axios)
  App.js          Main app with routing
```
