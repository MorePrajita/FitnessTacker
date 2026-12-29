# Manual testing guide and test report

**Project:** FitTrack &nbsp;|&nbsp; **Test date:** 11 Dec 2026 &nbsp;|&nbsp; **Cases:** 54 &nbsp;|&nbsp; **Passed in a real browser:** 29 &nbsp;|&nbsp; **Passed at API level only:** 10 &nbsp;|&nbsp; **Still needs you:** 15

## 1. What manual testing is, and how to do it
Manual testing means using the app the way a real person would and checking, step by step, that what happens matches what should happen. For each case below:

1. **Do the steps** exactly as written (use a fresh account unless the case says otherwise).
2. **Compare** what you see with the *Expected result* column.
3. **Record** the result in your own copy: tick Pass or Fail, and for a Fail write what you saw (and take a screenshot).
4. **Report any failure** using the template in section 7.

Good habits: test one thing at a time, test the unhappy paths too (wrong password, empty fields), and re-test a fix before closing the bug.

## 2. What was done, and what is left for you
| Kind of check | Who/what ran it | Count | Result |
|---|---|---|---|
| Automated API and logic tests (real MongoDB) | Claude, in a sandbox | 74 tests | all pass |
| Automated frontend logic tests (India timezone) | Claude | 16 tests | all pass |
| Live API smoke test (production mode, includes CORS) | Claude | 27 checks | 27/27 pass (the same script found only 7/25 passing on your ORIGINAL backend) |
| Automated **browser** test: Firefox clicking through the real app | Claude | 26 flows | 26/26 pass |
| Load test | Claude | 6 scenarios | 0 failed requests (see `LOAD_TEST.md`) |
| **Cases marked PASS (browser)** | a real Firefox session (the UI-nn flows) | 29 | pass |
| **Cases marked PASS (API only)** | API/integration tests; these steps were not clicked through in a browser, so please spot-check a few yourself | 10 | pass |
| **Cases marked NOT RUN** | **you** (real phones, other browsers, real AI photo, your live deployment, a few UI spot-checks) | 15 | pending |

**Honest note:** I could not hold a phone, use Chrome/Safari/Edge, or call a real AI service from my environment. The browser tests used Firefox and a stand-in ("stub") for the AI provider. Those gaps are exactly the NOT RUN rows.

## 3. Set up to test locally
1. Install Node.js 20+ and MongoDB (or use an Atlas connection string). Follow "Run it locally" in the README.
2. Start the API (`npm run dev` in `server/`) and the site (`npm run dev` in `client/`).
3. Create the demo data: `npm run seed:demo` (in `server/`). Demo login: `demo@fittrack.app` / `Demo@12345`.
4. Create an admin: register an account, then `npm run make-admin -- that@email` and log in again.
5. For brand-new-user cases, sign up with a new email each time (any address works locally).

## 4. Cross-reference of the automated checks
`API-nn` = step in `npm run smoke` (`server/scripts/smoke.js`). `UI-nn` = flow in `docs/testing/ui_e2e_selenium.py`.
`*.test.js` = files in `server/tests/`. To re-run everything: see section 8.

## 5. Test cases
In the tables, **Run by me** shows the result and the evidence ("browser" = clicked through in real Firefox, "API only" = verified by automated API tests). Use the last column for your own result.

### A. Accounts and login

| ID | Test | Steps | Expected result | Run by me | Your result |
|---|---|---|---|---|---|
| MT-01 | Landing page | Open the home page and scroll to the bottom. | Hero slideshow, a "How it works" section, a "What's inside" section and a footer with a GitHub link. **No testimonials.** | **PASS (browser)**<br><sub>UI-01</sub> | &#9744; Pass &#9744; Fail |
| MT-02 | Sign up | Login page, then "Sign up". Enter a name, a new email and a password of 8+ characters. | Account created; you land on "Set your baseline" (onboarding). | **PASS (browser)**<br><sub>UI-05, API-05</sub> | &#9744; Pass &#9744; Fail |
| MT-03 | Weak password | Sign up with the password `123`. | Refused: "at least 8 characters". No account created. | **PASS (API only)**<br><sub>API-07</sub> | &#9744; Pass &#9744; Fail |
| MT-04 | Duplicate email | Sign up again with an email that already exists. | Message "An account with this email already exists". | **PASS (API only)**<br><sub>API-06</sub> | &#9744; Pass &#9744; Fail |
| MT-05 | Wrong password | Log in with a correct email and a wrong password. | Exactly ONE message "Incorrect email or password"; you stay on the login page. | **PASS (browser)**<br><sub>UI-02, API-08</sub> | &#9744; Pass &#9744; Fail |
| MT-06 | Correct login | Log in with the demo account. | Dashboard opens and says "Hi, Demo!". | **PASS (browser)**<br><sub>UI-25, API-09</sub> | &#9744; Pass &#9744; Fail |
| MT-07 | Protected pages | While logged out, type `/app` and then `/admin` into the address bar. | Both send you to the login page. | **PASS (browser)**<br><sub>UI-03, UI-04</sub> | &#9744; Pass &#9744; Fail |
| MT-08 | Expired session | Log in. In the browser dev tools (Application, Local Storage) change the `token` to junk and refresh. | You are logged out and sent to login. No blank dashboard. | **PASS (browser)**<br><sub>UI-22</sub> | &#9744; Pass &#9744; Fail |
| MT-09 | Log out | Profile page, then "Log out". | You land on the login page and your session is cleared. | **PASS (browser)**<br><sub>UI-24 (admin), script check (member)</sub> | &#9744; Pass &#9744; Fail |
| MT-10 | Delete my account | Profile, "Delete account...", type your password, confirm. | You are logged out; logging in again fails; your data is gone. | **PASS (browser)**<br><sub>UI-21, API-27</sub> | &#9744; Pass &#9744; Fail |

### B. Onboarding and profile

| ID | Test | Steps | Expected result | Run by me | Your result |
|---|---|---|---|---|---|
| MT-11 | Live calculation | On a new account enter age 22, weight 60, height 165. | BMI shows 22.0 (healthy range). A calorie target appears and changes if you change sex or goal. | **PASS (browser)**<br><sub>UI-06</sub> | &#9744; Pass &#9744; Fail |
| MT-12 | Goal choice | Try each goal. Use a height/weight giving BMI under 18.5. | Plan text updates. "Lose weight" is disabled when underweight. | **NOT RUN**<br><sub>rule is unit-tested; needs a UI check</sub> | &#9744; Pass &#9744; Fail |
| MT-13 | Target is saved | Finish onboarding, then open Profile. | Calorie target equals the one shown in onboarding (the original always saved 2000). | **PASS (browser)**<br><sub>API-12, UI-06</sub> | &#9744; Pass &#9744; Fail |
| MT-14 | Edit profile | Profile, "Edit profile details", change the weight, Save. | "Profile updated"; new weight and recalculated BMI shown. | **PASS (browser)**<br><sub>UI-18, API-13</sub> | &#9744; Pass &#9744; Fail |
| MT-15 | Invalid values | Edit profile and enter weight -5, or height 900. | Refused with a clear message. | **PASS (API only)**<br><sub>API-14</sub> | &#9744; Pass &#9744; Fail |
| MT-16 | Suggest a target | Edit profile, then "Suggest a target for my details". | The calorie field fills with a sensible number that changes with goal and weight. | **NOT RUN**<br><sub>logic is unit-tested; needs a UI check</sub> | &#9744; Pass &#9744; Fail |

### C. Food log

| ID | Test | Steps | Expected result | Run by me | Your result |
|---|---|---|---|---|---|
| MT-17 | Add food | Food page, "Add food entry", type `Poha`. | Calories auto-fill to 180. After Add the entry appears, the total updates, a "Food logged!" message shows. | **PASS (browser)**<br><sub>UI-07</sub> | &#9744; Pass &#9744; Fail |
| MT-18 | Saved for real | Reload the page. | The entry is still there. | **PASS (browser)**<br><sub>UI-08, API-16</sub> | &#9744; Pass &#9744; Fail |
| MT-19 | Missing calories | Type an unknown food, leave calories empty, press Add. | Blocked by the form ("fill out this field"). Nothing is saved. | **PASS (browser)**<br><sub>UI-08</sub> | &#9744; Pass &#9744; Fail |
| MT-20 | Delete a food entry | Click the bin icon and confirm. | The entry disappears and the total updates. | **PASS (API only)**<br><sub>API only (`logs.test.js`); UI click not automated</sub> | &#9744; Pass &#9744; Fail |
| MT-21 | Other people's data is safe | (Technical) a second user tries to delete your entry. | Refused (404); your entry is intact. | **PASS (API only)**<br><sub>API-20</sub> | &#9744; Pass &#9744; Fail |
| MT-22 | Early-morning log (India) | Set your computer to India time, 00:30. Add a meal. | It appears in TODAY's list (the original filed it under yesterday). | **NOT RUN**<br><sub>unit-tested under the India timezone; needs you</sub> | &#9744; Pass &#9744; Fail |

### D. Activity log

| ID | Test | Steps | Expected result | Run by me | Your result |
|---|---|---|---|---|---|
| MT-23 | Quick-add workout | Activity page, tap "Running", then "Add activity". | Appears immediately with minutes and kcal. No "undefined". | **PASS (browser)**<br><sub>UI-10</sub> | &#9744; Pass &#9744; Fail |
| MT-24 | Delete a workout | Click the bin and confirm. | It is removed and the empty message returns. | **PASS (browser)**<br><sub>UI-11, API-19</sub> | &#9744; Pass &#9744; Fail |
| MT-25 | Validation | Try 0 minutes, then 9999 minutes. | Both refused. | **PASS (API only)**<br><sub>`logs.test.js`</sub> | &#9744; Pass &#9744; Fail |

### E. Dashboard and reports

| ID | Test | Steps | Expected result | Run by me | Your result |
|---|---|---|---|---|---|
| MT-26 | Dashboard | After logging food, open the dashboard. | Eaten, target and remaining are correct. The burn bar is never red. The Smart Coach card loads. | **PASS (browser)**<br><sub>UI-12</sub> | &#9744; Pass &#9744; Fail |
| MT-27 | Honest status | On a brand-new account open Reports. | Status says "Getting started". It must never say "65% closer". | **PASS (browser)**<br><sub>UI-13</sub> | &#9744; Pass &#9744; Fail |
| MT-28 | Goal chart | Reports, then Goal. | Eaten vs burned bars with a dashed target line for 7 days; the sentence below matches the numbers. | **PASS (browser)**<br><sub>UI-14, API-21, screenshot</sub> | &#9744; Pass &#9744; Fail |
| MT-29 | Activity chart | Reports, then Activity. | 14 days; burned calories as bars; minutes as dots only on workout days. | **PASS (browser)**<br><sub>UI-15, API-22, screenshot</sub> | &#9744; Pass &#9744; Fail |
| MT-30 | Body chart | Save your weight on different days (or open the demo account), then Body. | A line through every weigh-in, BMI on the right axis, correct WHO status word. | **PASS (browser)**<br><sub>UI-16, UI-19, API-23, screenshot</sub> | &#9744; Pass &#9744; Fail |
| MT-31 | Consistency chart | Reports, then Consistency. | 30 days; days you missed show as dips; streak numbers are right. | **PASS (browser)**<br><sub>UI-17, API-24, screenshot</sub> | &#9744; Pass &#9744; Fail |
| MT-32 | Smart Coach rules | With goal "lose", log meals above your target on 3+ days. | Status "Needs attention" and a warning insight. | **NOT RUN**<br><sub>rules are unit/API-tested; needs a UI check</sub> | &#9744; Pass &#9744; Fail |
| MT-33 | Empty states | New account, open each chart page. | Friendly message, no error. | **PASS (browser)**<br><sub>UI-15, UI-17</sub> | &#9744; Pass &#9744; Fail |

### F. AI food photo

| ID | Test | Steps | Expected result | Run by me | Your result |
|---|---|---|---|---|---|
| MT-34 | Hidden without a key | Server with no AI key: open the Food page. | No AI button is shown. | **PASS (API only)**<br><sub>API-26, `ai.test.js`</sub> | &#9744; Pass &#9744; Fail |
| MT-35 | Flow with a test double | Using a stubbed AI: "AI food snap", choose any photo. | Form opens pre-filled as "Review AI estimate"; Add saves it with an AI badge. | **PASS (browser)**<br><sub>UI-09 (stubbed provider)</sub> | &#9744; Pass &#9744; Fail |
| MT-36 | REAL AI photo | On a server with a real API key, photograph a real meal. | A plausible dish name and calories; you can edit them; saved with an AI badge. | **NOT RUN**<br><sub>needs you and an API key</sub> | &#9744; Pass &#9744; Fail |
| MT-37 | Abuse limits | Upload a text file renamed `.jpg`; then a photo over 5 MB. | Both refused with clear messages. | **PASS (API only)**<br><sub>`ai.test.js`</sub> | &#9744; Pass &#9744; Fail |
| MT-38 | Failure handling | Use a wrong or expired key. | Friendly message; you can still log manually. | **PASS (API only)**<br><sub>`ai.test.js` (mocked failures); live not run</sub> | &#9744; Pass &#9744; Fail |

### G. Admin

| ID | Test | Steps | Expected result | Run by me | Your result |
|---|---|---|---|---|---|
| MT-39 | Admin access | Log in as an admin. | You land on the Admin Panel with stats. | **PASS (browser)**<br><sub>UI-24</sub> | &#9744; Pass &#9744; Fail |
| MT-40 | Non-admin blocked | Log in as a normal user and open `/admin`. | You are sent back to the app. | **PASS (browser)**<br><sub>UI-23</sub> | &#9744; Pass &#9744; Fail |
| MT-41 | No password hashes | Admin, Users. Look at the page and the network tab. | No `$2a$` / `$2b$` text anywhere. | **PASS (browser)**<br><sub>UI-24, `admin.test.js`</sub> | &#9744; Pass &#9744; Fail |
| MT-42 | Delete a user | Admin deletes a test user. | The user and all their data are gone; an admin cannot delete themselves. | **PASS (API only)**<br><sub>`admin.test.js`</sub> | &#9744; Pass &#9744; Fail |

### H. Look, feel and devices

| ID | Test | Steps | Expected result | Run by me | Your result |
|---|---|---|---|---|---|
| MT-43 | Phone navigation | Make the window phone-width (or use a phone). | A bottom bar with 5 tabs appears; each opens the right page. | **PASS (browser)**<br><sub>UI-26 (Firefox)</sub> | &#9744; Pass &#9744; Fail |
| MT-44 | Dark mode | Toggle "Dark Mode" in the sidebar and visit every page. | Everything stays readable; no white-on-white. | **PASS (browser)**<br><sub>UI-20 and dashboard screenshot; other pages not individually checked</sub> | &#9744; Pass &#9744; Fail |
| MT-45 | Real phone | Open the site on a real iPhone and a real Android phone. | Layout fits, bottom nav works, taps are easy, the photo picker opens the camera. | **NOT RUN**<br><sub>needs you</sub> | &#9744; Pass &#9744; Fail |
| MT-46 | Other browsers | Repeat the main journey in Chrome, Edge and Safari. | Same behaviour as Firefox. | **NOT RUN**<br><sub>only Firefox was available</sub> | &#9744; Pass &#9744; Fail |
| MT-47 | Keyboard only | Use only Tab, Shift+Tab, Enter and Space on the login and food forms. | Logical order, a visible focus ring, Enter submits. | **NOT RUN**<br><sub>needs you</sub> | &#9744; Pass &#9744; Fail |

### I. After you deploy (section 6)

| ID | Test | Steps | Expected result | Run by me | Your result |
|---|---|---|---|---|---|
| MT-48 | Health URL | Open `https://YOUR-API/api/health`. | `status: ok`, `db: connected`. | **NOT RUN**<br><sub>needs your deployment</sub> | &#9744; Pass &#9744; Fail |
| MT-49 | Smoke script | `npm run smoke -- <api-url> <frontend-url>` | `ALL GOOD: 27/27`. | **NOT RUN**<br><sub>passes against a local production-mode server; needs your deployment</sub> | &#9744; Pass &#9744; Fail |
| MT-50 | CORS in the browser | Open the live site with the dev tools Console open and log in. | No red CORS errors. | **NOT RUN**<br><sub>needs your deployment</sub> | &#9744; Pass &#9744; Fail |
| MT-51 | Cold start | Wait 20 minutes without visiting, then open the site and log in. | After about 4 seconds "The server is waking up" appears; login succeeds within roughly a minute. | **NOT RUN**<br><sub>needs your deployment</sub> | &#9744; Pass &#9744; Fail |
| MT-52 | Demo account live | Log in as `demo@fittrack.app` on the live site. | Dashboard has today's data and all charts have data. | **NOT RUN**<br><sub>passes locally (UI-25); needs your deployment</sub> | &#9744; Pass &#9744; Fail |
| MT-53 | Link preview | Paste your site URL into WhatsApp or LinkedIn. | A title and description appear. | **NOT RUN**<br><sub>needs your deployment</sub> | &#9744; Pass &#9744; Fail |
| MT-54 | Refresh on a deep link | On the live site open `/app/food` and press F5. | The page loads (no 404). | **NOT RUN**<br><sub>needs your deployment</sub> | &#9744; Pass &#9744; Fail |

## 6. After you deploy: your checklist
Do section I of the table above (MT-48 to MT-54), **then** these, because they need your hands:
- [ ] **MT-36 real AI photo** (only if you added an API key): try at least 5 different meals, including one non-food photo (it should say it can't recognise food).
- [ ] **MT-45 real phone**: the whole journey (sign up, onboarding, log a meal and a workout, open all four charts) on your own phone.
- [ ] **MT-46 other browsers**: the same journey in Chrome and one other browser.
- [ ] **MT-22 early-morning log** (India time).
- [ ] Share the link with one friend and watch them use it without helping. Note where they hesitate.

## 7. How to report a bug (copy this)
```
ID:            BUG-001
Title:         (one line: what is wrong)
Where:         (page and button, e.g. Food page, Add button)
Steps:         1. ...  2. ...  3. ...
Expected:      (what should have happened)
Actual:        (what happened; paste any red text)
Device/browser: (e.g. Pixel 7, Chrome 130)
Account:       (demo / new user / admin)
Severity:      Blocker / Critical / High / Medium / Low
Screenshot:    (attach)
```
Add fixed bugs to `DEFECT_LOG.md`, which already lists the 45 defects found in the original code and 6 mistakes caught during this work.

## 8. Re-run the automated checks
```bash
cd server && npm test                                   # 74 API + logic tests (needs MongoDB; MONGO_URI_TEST to choose the database)
cd client && npm test                                   # 16 tests; on Mac/Linux run: TZ=Asia/Kolkata npm test
cd server && npm run smoke -- http://localhost:5000     # 27-step check of a RUNNING API (add your frontend URL as a 2nd argument to test CORS)
python3 docs/testing/ui_e2e_selenium.py                 # browser test (needs Firefox + geckodriver + `pip install selenium pillow`; see the file header)
cd server && npm run loadtest                           # see LOAD_TEST.md
```
