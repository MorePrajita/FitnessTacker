# Deploying FitTrack (free tier)

**You will set up three free services:** MongoDB Atlas (database), Render (backend API), Vercel (frontend).
Plan about **1 hour** the first time. Do the steps **in this order**, because each step needs a value from the previous one.

> Dashboards change their wording from time to time. If a button label here doesn't match exactly, follow the
> on-screen wording; the *settings* (root directory, build command, environment variables) are what matter.

Keep a scratch note open and paste these as you go:
`ATLAS_URI` , `JWT_SECRET` , `API_URL` (Render) , `FRONTEND_URL` (Vercel).

---

## 0. Before you start
- Push the project to GitHub (the repo already exists: `MorePrajita/FitnessTacker`).
- Confirm it works locally first (`docs/testing/MANUAL_TESTING.md`, section 3).
- Make sure **no `.env` file is committed** (`git ls-files | grep .env` should print only `.env.example` files).

## 1. Database: MongoDB Atlas (free M0 cluster)
1. Create an account at mongodb.com/atlas and create a **free (M0) cluster**. Any nearby region (Mumbai if offered) is fine.
2. **Database Access** -> add a database user. Choose a password **without special characters** (letters and digits only), because special characters must be URL-encoded inside the connection string.
3. **Network Access** -> *Add IP address* -> **Allow access from anywhere (0.0.0.0/0)**.
   Render's free tier has no fixed outgoing IP address, so a fixed allow-list isn't possible. Your database user's password is what protects the data, so keep it strong and never commit it.
4. **Connect** -> *Drivers* -> copy the connection string. It looks like
   `mongodb+srv://USER:PASSWORD@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority`
5. Put your password in and **add a database name** before the `?`:
   `mongodb+srv://USER:PASSWORD@cluster0.abcde.mongodb.net/fittrack?retryWrites=true&w=majority`
   This is your `ATLAS_URI`.

## 2. (Optional) AI food photos: Gemini API key
Skip this step if you don't want the AI photo feature; the button is simply hidden and everything else works.
1. Go to Google AI Studio and create an API key. **Check there for the current free-tier availability and limits.**
2. Note the name of a current Gemini model that supports images. The server's default is `gemini-3.5-flash`.
   Model names change; if photos later fail with an "AI service" error, look at the Render logs and set `GEMINI_MODEL` to a current model name.

## 3. Backend: Render
1. Create a Render account, then **New -> Web Service**, and connect your GitHub repo.
2. Settings:

| Setting | Value |
|---|---|
| Root Directory | `server` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Instance type | Free |
| Health Check Path | `/api/health` |

3. **Environment variables** (Environment tab):

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGO_URI` | your `ATLAS_URI` |
| `JWT_SECRET` | a long random string (see below) |
| `CLIENT_URL` | put a placeholder like `https://placeholder.vercel.app` for now; you'll fix it in step 5 |
| `APP_TIMEZONE` | `Asia/Kolkata` |
| `SEED_DEMO_ON_START` | `true` (creates the demo account, see note below) |
| `GEMINI_API_KEY` | your key (only if you did step 2) |

Generate a `JWT_SECRET` on your computer:
```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
4. Deploy. When the log says `FitTrack API listening`, open `https://YOUR-SERVICE.onrender.com/api/health`.
   You should see `{"status":"ok","db":"connected",...}`. That URL (without `/api/health`) is your `API_URL`.

**If the service fails to start**, the log tells you why on purpose: the server refuses to boot with a missing/weak `JWT_SECRET`, missing `MONGO_URI`, or missing `CLIENT_URL`.

*About the demo account:* with `SEED_DEMO_ON_START=true`, the account `demo@fittrack.app` (password `Demo@12345`) is rebuilt with fresh sample data every time the server starts. Anything a visitor changes in it is reset on the next restart. Never use a real person's email for it.

## 4. Frontend: Vercel
1. Create a Vercel account, **Add New -> Project**, import the same GitHub repo.
2. Settings:

| Setting | Value |
|---|---|
| Root Directory | `client` |
| Framework Preset | Vite (usually auto-detected) |
| Build Command | `npm run build` |
| Output Directory | `dist` |

3. **Environment Variables**: `VITE_API_URL` = `https://YOUR-SERVICE.onrender.com/api`
   (your `API_URL` **plus `/api`**, no trailing slash).
4. Deploy. The resulting address, e.g. `https://fitness-tacker.vercel.app`, is your `FRONTEND_URL`.
   (`client/vercel.json` already makes page refreshes on routes like `/app/food` work.)

> The build runs TypeScript checks (`tsc -b`). Your original project failed this step; this version passes.

## 5. Connect them (CORS)
Back in **Render -> Environment**, change `CLIENT_URL` to your exact `FRONTEND_URL`:
`https://fitness-tacker.vercel.app` (no trailing slash, no path). Save; Render redeploys automatically.
If you later add a custom domain, list both separated by a comma.

## 6. Make yourself an admin (optional)
1. On the live site, **sign up** with your own email.
2. On your computer, in the `server` folder, run the helper against the *Atlas* database:

Mac / Linux:
```
MONGO_URI="YOUR_ATLAS_URI" npm run make-admin -- you@example.com
```
Windows PowerShell:
```
$env:MONGO_URI="YOUR_ATLAS_URI"; npm run make-admin -- you@example.com
```
3. Log out and back in on the live site: you now land on the Admin Panel.

## 7. Verify the deployment (10 minutes)
From the `server` folder on your computer:
```
npm run smoke -- https://YOUR-SERVICE.onrender.com https://YOUR-FRONTEND.vercel.app
```
Expected: `ALL GOOD: 27/27 checks passed.` (If the server was asleep it waits up to 30 s for it to wake up; re-run once if it times out.)
It creates two throw-away accounts and deletes them afterwards.

Then work through section 6 ("After you deploy") of `docs/testing/MANUAL_TESTING.md`, including a **real phone**.

## 8. Finishing touches
- Replace `YOUR-FRONTEND-URL` in the top of `README.md` with your Vercel address.
- Add the live link to your GitHub repo's **About** box and to your resume.
- Fill in the "your part of the project" lines in the README (see the note in the file).

---

## About free-tier sleeping (cold starts)
Render stops a free web service after **15 minutes without traffic** and starts it again on the next request, which takes roughly **30-60 seconds**. Free services also use a monthly allowance of 750 instance hours (one always-on service fits in a month).
- The login page already tells people "the server is waking up" after 4 seconds, and the app waits up to 60 seconds before giving up.
- To keep it awake during an application period, you can point a free uptime monitor (e.g. UptimeRobot, cron-job.org) at `https://YOUR-SERVICE.onrender.com/api/health` every 5-10 minutes. Render doesn't officially support this trick, so treat it as a convenience, not a guarantee.
- Free services can also be restarted by Render at any time (another reason the demo account re-seeds itself).

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Browser console says **CORS** / "blocked by CORS policy" | `CLIENT_URL` on Render doesn't exactly match your Vercel address (typos, `http` vs `https`, trailing `/`). Fix it and let Render redeploy. |
| Every page says "Cannot reach the server" | `VITE_API_URL` missing or wrong on Vercel (must end with `/api`). After changing it, **redeploy** the frontend: Vite bakes the value in at build time. |
| First request is very slow, then fine | Cold start (above). Normal on free hosting. |
| Render log: `JWT_SECRET is required` / `CLIENT_URL is required` | Add the missing environment variable. |
| Render log: `connect ECONNREFUSED` / `Server selection timed out` | Atlas Network Access doesn't allow 0.0.0.0/0, or the password in `MONGO_URI` has special characters / is wrong. |
| Log in works, then you're logged out again | The server's `JWT_SECRET` changed (every redeploy with a new secret invalidates old sessions). Keep it constant. |
| Vercel build fails | Open the build log; the TypeScript error names the file and line. Run `npm run build` locally first. |
| AI button is missing | No API key set (intended). Check `GEMINI_API_KEY` on Render and the logs for `AI food recognition enabled`. |
| AI photo says "not configured correctly" | Key rejected or model name retired. Check the Render log line starting `[ai]` and update the key or `GEMINI_MODEL`. |
| Demo dashboard looks empty | `SEED_DEMO_ON_START` isn't `true`, or the server hasn't restarted since the data aged. Restart the service. |

## Security checklist before sharing the link
- [ ] No `.env` committed; `JWT_SECRET` is random and only stored on Render
- [ ] Atlas user has a strong password; it is not reused anywhere else
- [ ] `CLIENT_URL` lists only your real frontend address
- [ ] You changed nothing to disable rate limiting (`RATE_LIMIT_DISABLED` must **not** be set on Render)
- [ ] The only admin account is yours
