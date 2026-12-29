# Defect log

Every problem found while preparing FitTrack to go live, how it was found, and how the fix was verified.
**45 defects** were found in the original code (D-01 to D-45), plus **6 mistakes made during this work itself** (section 2), listed honestly because catching your own mistakes is part of testing.

**Severity:** *Blocker* = cannot go live - *Critical* = security or data-loss - *High* = a feature is broken or misleading - *Medium* = wrong or confusing behaviour - *Low* = cosmetic or minor.

**How found:** *Read* = code review - *Baseline* = ran the ORIGINAL server and measured it - *Build* = compiler/build output - *Browser* = real-browser test or screenshot review.
(The "Baseline" results come from running the original backend against a real MongoDB and from running the same 25-check smoke script against it: only 7 of 25 passed; the new code passes 27 of 27.)

## 1. Defects in the original code

| ID | Severity | Area | Problem | Found by | Status / verified by |
|---|---|---|---|---|---|
| D-01 | Blocker | Build | `npm run build` fails with 17 TypeScript errors, so a Vercel deploy would fail (it only worked locally because `vite build` skips type checks) | Build | Fixed. Build passes, 0 TS errors |
| D-02 | Blocker | Deploy | Frontend hard-coded `http://localhost:5000/api`; backend allowed only `localhost:5173` for CORS | Read | Fixed with `VITE_API_URL` / `CLIENT_URL` |
| D-03 | Blocker | Auth | With no `JWT_SECRET` set, **register works but login crashes (500)**: users can sign up but never log in | Baseline | Fixed: server refuses to start in production without a strong secret (5 startup checks) |
| D-04 | Critical | Security | Hard-coded fallback secret `"supersecret"` used to sign tokens: anyone could forge a login | Read | Fixed |
| D-05 | Critical | Security | Admin "users" API returned every user's **password hash** | Read | Fixed. `admin.test.js` asserts no hash appears; checked in the browser too |
| D-06 | High | Security | No password rules or email check: accepted a 1-character password and `notanemail` | Baseline | Fixed (8+ chars, valid email). Smoke API-07 |
| D-07 | Medium | Security | Missing fields caused a 500 and leaked an internal JavaScript error message to the user | Baseline | Fixed. Smoke API-10 |
| D-08 | Medium | Security | No brute-force protection, security headers, request-size limit or input limits | Read | Fixed (rate limits, helmet, 100 KB body cap). `ratelimit.test.js` |
| D-09 | Medium | Security | `/admin` pages loaded for anyone who typed the URL (only the API was protected) | Read | Fixed with route guards. UI-04, UI-23 |
| D-10 | Low | Data | Deleting a user left their meals, workouts and profile behind | Read | Fixed. `admin.test.js` |
| D-11 | High | Data | **Onboarding calorie/burn targets silently discarded**; everyone ended up with 2000/400 | Baseline | Fixed. Smoke API-12 |
| D-12 | High | Profile | Profile page "Save changes" called `PUT /user/profile`, which doesn't exist (always 404) | Baseline | Fixed. Smoke API-13, UI-18 |
| D-13 | High | Food | "Food logs for a date" always returned an empty list because the date was never stored | Baseline | Fixed. Smoke API-16 |
| D-14 | High | Dates | Dates came from UTC: for India (UTC+5:30) a meal logged between 00:00 and 05:30 was filed under yesterday and vanished from "today" | Read + unit test | Fixed (local-day strings everywhere). Unit tests run in the India timezone; `backfill:dates` migrates old data |
| D-15 | High | Activity | Delete workout used a wrong route and the wrong id field; always failed, and the row never left the screen | Baseline | Fixed. UI-11 |
| D-16 | Medium | Activity | A newly added workout was inserted into the list as a wrapper object, corrupting the list | Read | Fixed. UI-10 |
| D-17 | Medium | Activity | Workout calories displayed as "undefined kcal" (field name mismatch) | Read | Fixed. UI-10 asserts it |
| D-18 | Low | Dashboard | Greeting always said "User" (frontend read `username`, API sends `name`) | Read | Fixed. UI-06 |
| D-19 | High | BMI | Health status said "Healthy" for every BMI under 25 (including underweight); no data showed "Overweight" | Read | Fixed with WHO categories computed on the server. Unit + API tests |
| D-20 | Medium | Validation | Negative, zero or absurd calories and durations were accepted | Baseline | Fixed. `logs.test.js`, smoke API-17 |
| D-21 | High | Charts | **Body chart had one data point** (no weight history), so it drew a dot, not a trend | Baseline | Fixed with a weight history table. `reports.test.js`; browser screenshot |
| D-22 | High | Charts | Goal chart plotted calories (about 2,000) and "steps" (about 10,000) on the same axis; steps are never tracked and the target was repeated seven times | Read | Rebuilt: eaten vs burned vs target per day |
| D-23 | High | Charts | Consistency chart left out days with no logs, hiding exactly what it should show; loaded every log ever | Baseline | Fixed: 30 zero-filled days, streaks computed |
| D-24 | Medium | Charts | "Last 14 days" activity chart actually took the last 14 *entries*; "Most Recent Session" showed a day total | Read | Fixed |
| D-25 | Medium | Charts | Dashboard burn bar turned red when you *exceeded* the burn goal (that is good news) | Browser | Fixed |
| D-26 | High | Trust | Reports page showed a hard-coded **"On Track: you are 65% closer to your goal"** to every user, even with no data | Read | Replaced by a status calculated from the last 7 days |
| D-27 | High | Trust | Landing page showed invented testimonials ("Real feedback from people using FitTrack") from people who don't exist | Read | Removed; replaced by honest how-it-works content |
| D-28 | Medium | Onboarding | Goal forced from BMI with no choice; calories from a fixed age table ignoring height, weight and sex; "achievement date" was an arbitrary 30/90/120 days | Read | Rebuilt: user chooses goal, Mifflin-St Jeor target, real weeks estimate (unit tested) |
| D-29 | High | AI feature | AI Food Snap never worked: button commented out, wrong URL (`/api/api/image-analysis`), and **no such route on the server** | Baseline | Rebuilt: optional vision model with a review step, hidden when no key. `ai.test.js`, UI-09 |
| D-30 | Medium | Login | Login navigated to the app even after a *failed* login; admins were never redirected (role never sent) | Read | Fixed. UI-02, UI-24 |
| D-31 | Medium | Admin | Admins had no logout button; "Back to user app" bounced straight back | Read | Fixed. UI-24 |
| D-32 | Low | Admin | A page called an endpoint that doesn't exist (`/admin/users-status`) | Baseline | Dead page removed |
| D-33 | High | Mobile | **No navigation on phones**: the sidebar hides below 1024 px and the bottom nav was switched off, with stale routes | Browser | Fixed. UI-26 |
| D-34 | Medium | UI | `Card` and `Button` glued class names together, so overrides were ignored: the "Your goal" card was white text on a white background | Browser | Fixed (class merging). Screenshot re-checked |
| D-35 | Low | UI | Three `<Toaster>` components mounted at once: every notification appeared twice | Read | Fixed. UI-02 asserts exactly one |
| D-36 | Medium | Session | No handling of expired or invalid login sessions (no response interceptor): after a token expired, every page silently showed empty data instead of logging the user out | Read | Fixed (401 handling clears the session and redirects). UI-22 |
| D-37 | Low | Privacy | Debug output printed users' full food and activity API responses to the browser console, and many errors were swallowed silently | Read | Fixed (removed; errors now shown to the user) |
| D-38 | Medium | Performance | Dashboard and report endpoints loaded **all** of a user's logs; admin lists were unbounded | Baseline | Fixed with date ranges, caps and indexes. See `LOAD_TEST.md` |
| D-39 | Medium | Performance | No database indexes | Read | Fixed |
| D-40 | Medium | Stability | Server accepted requests before the database was connected; no health endpoint; no graceful shutdown | Read | Fixed. Startup and SIGTERM checks |
| D-41 | Low | Performance | One 815 KB JavaScript bundle | Build | Code-split: main bundle about 337 KB (112 KB gzipped); charts load only when opened |
| D-42 | Low | Accessibility | Form labels not linked to inputs, icon buttons unnamed, slideshow ignored reduced-motion | Read | Fixed (labels, aria-labels, motion preference) |
| D-43 | Medium | Profile | The Profile form had no calorie-target field, so changing your goal never changed your target | Read | Fixed: editable target plus a "suggest a target" helper. UI-18 |
| D-44 | Low | Design | Profile and onboarding pages were dark-only regardless of the theme setting; old green favicon | Browser | Fixed |
| D-45 | Medium | Demo | A seeded demo account goes stale: after a few days "today" is empty | Browser | Mitigated: `SEED_DEMO_ON_START` refreshes it on every boot. Verified |

## 2. Mistakes made during this project (caught by testing)

| ID | What went wrong | Caught by | Resolution |
|---|---|---|---|
| L-01 | First version of the activity report was about 6x **slower** than the original (an unnecessary food query plus MongoDB aggregation overhead) | Load test comparison | Measured alternatives; switched to projected queries; now on par with the original while returning correct, zero-filled data |
| L-02 | My own write-load test inserted about 6,000 rows on one date, polluting the data and distorting later measurements | Query plan showed 6,750 entries examined | Cleaned the data and re-ran; write test now runs last |
| L-03 | The first version of `scripts/loadtest.js` requested URLs without `/api`, so every request was a 404 and the table showed nonsense | Reading the output (0 successes at 5,000 req/s) | Fixed, and added a pre-flight check so the script refuses to print numbers if its own requests fail |
| L-04 | The live smoke script was named so that `npm test` auto-discovered and ran it; on your machine `npm test` would fail with a connection error | Test count didn't add up (74 vs 73) | Renamed to `scripts/smoke.js`, exposed as `npm run smoke`. I then made the same mistake with the load-test script (same cause, caught by the same test-count check), so `tests/discovery.test.js` now fails if any badly named file could be auto-run |
| L-05 | Logout was coded to go to the home page but, because of a race with the route guards, actually went to `/login` | Browser test | Code now states the real destination explicitly |
| L-06 | Cosmetic slips in my own first versions: units rendered as "22 Yrs / 165 Cm / 2100 Kcal" on the Profile page, and BMI shown as "22" instead of "22.0" | Browser screenshots and test | Fixed (units stay lowercase; BMI always one decimal) |

## 3. What this log does NOT cover
- Only **Firefox** was used for browser testing; Chrome, Edge and Safari (including real phones) still need a manual pass (see `MANUAL_TESTING.md`).
- **AI Food Snap** was verified with a stubbed vision model and mocked HTTP calls, not a live API key.
- Load figures come from a single shared CPU core and show *relative* improvement, not what your hosting will deliver.
