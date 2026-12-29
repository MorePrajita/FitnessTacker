# FitTrack - Fitness Tracking Web App

Log meals and workouts, track weight and BMI, and get weekly insights from your own data.
A full-stack app built with **React + TypeScript**, **Node/Express** and **MongoDB**.

# Live Demo
- **Frontend:** https://fitness-tacker.vercel.app
- **Backend API:** https://fitnesstacker.onrender.com
- **Note:** Hosted on Render's free tier—first request after inactivity may take ~50s to wake up.
> The first load after a quiet period can take up to a minute, because the free hosting tier puts the server to sleep.

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="Dashboard with calories, Smart Coach insights and weekly chart" width="46%">
  &nbsp;
  <img src="docs/screenshots/dashboard-dark.png" alt="The same dashboard in dark mode" width="46%">
</p>
<p align="center">
  <img src="docs/screenshots/goal-report.png" alt="Goal report: calories eaten and burned against the daily target" width="46%">
  &nbsp;
  <img src="docs/screenshots/body-report.png" alt="Body report: real weight history and BMI" width="46%">
</p>
<p align="center">
  <img src="docs/screenshots/mobile-dashboard.png" alt="Phone layout" width="24%">
</p>

## Features

**For users**
- Sign up / log in (JWT), onboarding that calculates **BMI** and a **personal daily calorie target** (Mifflin-St Jeor formula) from age, sex, height and weight, with a goal you choose
- **Food log** with quick-add, calorie suggestions for common foods, and per-meal grouping
- **Activity log** with quick-add workouts and calorie estimates
- **Dashboard**: calories eaten vs target, calories burned vs goal, BMI, and a weekly chart
- **Four report pages** (Goal, Activity, Body, Consistency) with real daily data, streaks, and missed days shown honestly
- **Smart Coach**: weekly insights computed from your own logs (calories vs target, activity vs the WHO 150 min/week guideline, logging streak, projected weekly weight change)
- **AI Food Snap** (optional): photograph a meal and a vision model estimates the calories. You review and edit before anything is saved
- Light and dark themes, full phone layout with bottom navigation, delete-my-account

**For admins**: user list, all food and activity logs, platform stats, user deletion (removes all of that user's data).

### About the "AI" parts, honestly
- **Smart Coach is rule-based analytics, not a language model.** Every sentence traces back to a number from your data. That is deliberate: it is free, instant, testable and works offline.
- **AI Food Snap is a real vision model** (Google Gemini or Anthropic Claude, whichever API key you configure). Without a key the button is hidden.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, React Router, axios |
| Backend | Node.js, Express 5, Mongoose 9, zod (validation), JWT, bcrypt, helmet, rate limiting |
| Database | MongoDB (Atlas in production) |
| Testing | node:test + supertest (API), vitest (frontend logic), Selenium + Firefox (browser), autocannon (load) |
| Hosting | Vercel (frontend), Render (backend), MongoDB Atlas (database) |

## Project structure

```
client/                      React app
  src/pages/                 screens (Dashboard, FoodLog, reports, Profile, ...)
  src/components/            shared UI, charts, Smart Coach card
  src/context/AppContext.tsx session + recent data (typed, 401-aware)
  src/utils/                 date handling, calorie/BMI maths (unit tested)
server/
  routes/                    auth, profile, food, activity, reports, insights, ai, admin
  services/                  analytics queries, Smart Coach engine, AI vision client
  middleware/                auth, validation, rate limits, error handler
  models/                    User, Profile, FoodLog, ActivityLog, WeightLog
  scripts/                   seed-demo, make-admin, backfill-dates, smoke, loadtest
  tests/                     74 automated API + unit tests
docs/                        DEPLOYMENT.md, testing/ (manual test guide, defect log, load test)
```

## Run it locally

You need **Node.js 20+** and **MongoDB** (local, or a free MongoDB Atlas cluster).

```bash
# 1. Backend
cd server
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
npm install
npm run dev                   # http://localhost:5000  (check http://localhost:5000/api/health)

# 2. Frontend (new terminal)
cd client
cp .env.example .env
npm install
npm run dev                   # http://localhost:5173
```

Optional helpers (run inside `server/`):

```bash
npm run seed:demo                       # creates demo@fittrack.app with 45 days of sample data
npm run make-admin -- you@example.com   # promote a registered user to admin
```

### Environment variables
Full, commented list in [`server/.env.example`](server/.env.example) and [`client/.env.example`](client/.env.example). The important ones:

| Where | Variable | Purpose |
|---|---|---|
| server | `MONGO_URI` | database connection string |
| server | `JWT_SECRET` | signs login tokens (required in production, 24+ chars) |
| server | `CLIENT_URL` | frontend URL allowed by CORS (required in production) |
| server | `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` | optional, enables AI Food Snap |
| client | `VITE_API_URL` | backend URL including `/api` |

In production the server **refuses to start** with a missing or weak `JWT_SECRET`, a missing `CLIENT_URL` or `MONGO_URI`, instead of failing quietly later.

## API overview

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register` `POST /api/auth/login` `GET /api/auth/me` `DELETE /api/auth/me` |
| Profile | `GET/POST/PUT /api/profile` `GET /api/profile/stats` |
| Food | `GET /api/food-log?from&to&limit` `GET /api/food-log/:date` `POST /api/food-log` `DELETE /api/food-log/:id` |
| Activity | same shape under `/api/activity-logs` |
| Reports | `GET /api/reports/goal` `/activity` `/body` `/consistency` (`?to=YYYY-MM-DD&days=N`) |
| Insights | `GET /api/insights` |
| AI | `GET /api/ai/status` `POST /api/ai/food-snap` (multipart `image`) |
| Admin | `GET /api/admin/dashboard-stats` `/users` `/food-logs` `/activity-logs` `DELETE /api/admin/users/:id` |
| Health | `GET /api/health` |

## Testing

```bash
cd server && npm test                    # 74 tests against a real MongoDB (set MONGO_URI_TEST to use another DB)
cd client && npm test                    # 16 tests of the date and calorie maths
cd server && npm run smoke -- <api-url> <frontend-url>   # 27-step live check of a running/deployed API
cd server && npm run loadtest            # simulated crowd (see docs/testing/LOAD_TEST.md)
```

The manual test plan, results, and a log of the defects found and fixed are in [`docs/testing/`](docs/testing/MANUAL_TESTING.md).

## Design decisions worth knowing
- **Calendar days come from the user's own clock** (`YYYY-MM-DD`), not UTC. A meal logged at 1 AM in India stays on that day. This is unit tested under the India timezone.
- **Reports are zero-filled** so a missed day shows as a dip instead of vanishing, which keeps streaks and trends honest.
- **BMI is always calculated on the server**; the client can't submit its own.
- **Queries are bounded** (date ranges, caps, indexes) and **inputs are validated** on every endpoint.

## Deploying
See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) (MongoDB Atlas, Render, Vercel; about 1 hour the first time).

## Known limitations
- No password reset or email verification yet.
- Calorie and BMI figures are estimates for general guidance, not medical advice.
- Free hosting sleeps when idle (first request can take ~30-60 s).
- No step tracking; AI food estimates are approximate by nature.

## Project history and credits
Originally built as an **MCA Semester II mini project by a team of 3** under a project mentor. The backend was first built on Strapi CMS and then migrated to a custom Express + MongoDB backend for performance and control.
This version adds production hardening: validation and security fixes, correct date handling, real chart data, the Smart Coach, optional AI Food Snap, a new visual design, mobile navigation, automated tests and deployment documentation.
<!-- TODO (your decision): add 2-3 lines about YOUR part of the project here. Recruiters will ask. -->

## License
Developed for educational purposes as part of MCA academic coursework.
