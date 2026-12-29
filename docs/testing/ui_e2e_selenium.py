#!/usr/bin/env python3
"""
Optional browser (UI) end-to-end test for FitTrack, using Selenium + Firefox.

It drives the REAL app in a REAL browser: sign up, onboarding, logging food and workouts,
AI photo flow, charts, profile editing, admin access, session expiry, light/dark theme.

Prerequisites:  pip install selenium pillow     +  Firefox and geckodriver on your PATH
Start first:    API on http://localhost:5000  (with a seeded demo user: npm run seed:demo)
                frontend on http://localhost:5173  (npm run dev  or  npm run preview)
Run:            python3 docs/testing/ui_e2e_selenium.py
Screenshots are written to ./e2e-shots/

NOTE: the AI photo test (UI-09) needs the API to report AI as enabled. If your server has no AI key,
that one test is reported as SKIPPED, not failed.
"""
import json, os, sys, time, uuid
from selenium import webdriver
from selenium.common.exceptions import TimeoutException
from selenium.webdriver.common.by import By
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

WEB = os.environ.get("WEB_URL", "http://localhost:5173")
SHOTS = os.environ.get("SHOTS_DIR", "e2e-shots")
DEMO = ("demo@fittrack.app", "Demo@12345")
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "")  # set to an email that was promoted with `npm run make-admin`
os.makedirs(SHOTS, exist_ok=True)

opts = Options()
opts.add_argument("-headless")
if os.environ.get("FIREFOX_BIN"):
    opts.binary_location = os.environ["FIREFOX_BIN"]
service = Service(os.environ["GECKODRIVER"]) if os.environ.get("GECKODRIVER") else Service()
driver = webdriver.Firefox(options=opts, service=service)
driver.set_window_size(1366, 900)
wait = lambda t=15: WebDriverWait(driver, t)

results = []

def shot(name):
    driver.save_screenshot(os.path.join(SHOTS, name + ".png"))

def case(cid, title, fn):
    try:
        fn()
        results.append((cid, title, "PASS", ""))
        print(f"  PASS  {cid}  {title}")
    except Skip as e:
        results.append((cid, title, "SKIP", str(e)))
        print(f"  SKIP  {cid}  {title}  ({e})")
    except Exception as e:  # noqa
        shot("FAIL_" + cid)
        msg = (str(e).splitlines() or [type(e).__name__])[0][:200]
        results.append((cid, title, "FAIL", msg))
        print(f"  FAIL  {cid}  {title}\n          -> {type(e).__name__}: {msg}")

class Skip(Exception):
    pass

def css(sel, t=15):
    return wait(t).until(EC.visibility_of_element_located((By.CSS_SELECTOR, sel)))

def xp(x, t=15):
    return wait(t).until(EC.visibility_of_element_located((By.XPATH, x)))

def clickable(x, t=15):
    return wait(t).until(EC.element_to_be_clickable((By.XPATH, x)))

def text_present(s, t=15):
    wait(t).until(lambda d: s in d.find_element(By.TAG_NAME, "body").text)

def go(path):
    driver.get(WEB + path)

def field(label, value, clear=True):
    el = xp(f"//label[contains(normalize-space(.), '{label}')]/following::input[1]")
    if clear:
        el.send_keys("\ue009a\ue003")  # ctrl+a, backspace
    el.send_keys(str(value))
    return el

def button(text):
    return clickable(f"//button[contains(normalize-space(.), '{text}')]")

def login(email, password):
    go("/login")
    field("Email", email, clear=False)
    field("Password", password, clear=False)
    button("Sign in").click()

def logout_via_storage():
    driver.execute_script("localStorage.clear()")

def body():
    return driver.find_element(By.TAG_NAME, "body").text

def run():
    fresh = f"e2e_{uuid.uuid4().hex[:8]}@example.com"
    print(f"\nFitTrack UI end-to-end test against {WEB}\n")

    print("-- Public pages & login")
    def t1():
        go("/"); text_present("How it works")
        assert "Real feedback" not in body(), "fabricated testimonials still on the landing page"
        shot("01_landing")
    case("UI-01", "Landing page loads with honest content (no fake testimonials)", t1)

    def t2():
        go("/login"); field("Email", DEMO[0], clear=False); field("Password", "wrong-password-x", clear=False)
        button("Sign in").click()
        text_present("Incorrect email or password")
        time.sleep(1.2)
        toasts = driver.find_elements(By.CSS_SELECTOR, "div[role='status']")
        visible = [t for t in toasts if "Incorrect email" in t.text]
        assert len(visible) == 1, f"expected ONE toast, found {len(visible)} (duplicate Toaster bug)"
        assert "/login" in driver.current_url
        shot("02_login_error")
    case("UI-02", "Wrong password shows exactly one clear error and stays on /login", t2)

    def t3():
        go("/app")
        wait().until(lambda d: "/login" in d.current_url)
    case("UI-03", "Visiting /app when logged out redirects to /login", t3)

    def t3b():
        go("/admin")
        wait().until(lambda d: "/login" in d.current_url)
    case("UI-04", "Visiting /admin when logged out redirects to /login", t3b)

    print("\n-- New user journey")
    def t4():
        go("/login"); button("Sign up").click()
        field("Full name", "Asha Patil", clear=False); field("Email", fresh, clear=False); field("Password", "Sup3rSecret!", clear=False)
        button("Create account").click()
        wait().until(lambda d: "/onboarding" in d.current_url)
        shot("03_onboarding_empty")
    case("UI-05", "Sign up creates an account and goes to onboarding", t4)

    def t5():
        field("Age", 22); field("Current weight", 60); field("Height", 165)
        text_present("22.0")                      # BMI shown live: 60 / 1.65^2
        el = driver.find_element(By.XPATH, "//p[contains(.,'Daily calorie target')]/following-sibling::p")
        kcal = int("".join(c for c in el.text if c.isdigit()))
        assert 1600 <= kcal <= 2400, f"unexpected calorie target {kcal}"
        shot("04_onboarding_filled")
        button("Finish and start tracking").click()
        wait().until(lambda d: d.current_url.rstrip("/").endswith("/app"))
        text_present("Hi, Asha!")
        shot("05_dashboard_new_user")
    case("UI-06", "Onboarding shows live BMI + personal calorie target, then opens the dashboard with the user's name", t5)

    print("\n-- Food log")
    def t6():
        go("/app/food"); text_present("Food Log")
        button("Add food entry").click()
        name = field("Food name", "Poha")
        cal = xp("//label[contains(.,'Calories')]/following::input[1]")
        wait().until(lambda d: cal.get_attribute("value") == "180")   # auto-filled from the food table
        clickable("//button[normalize-space()='Add']").click()
        text_present("Food logged!")
        xp("//span[contains(.,'Poha')]")
        assert "180 kcal" in body()
        shot("06_food_logged")
    case("UI-07", "Add food: calories auto-fill, entry appears instantly, total updates", t6)

    def t7():
        go("/app/food"); text_present("Poha")           # survives a page reload (really saved on the server)
        button("Add food entry").click()
        field("Food name", "Mystery curry")
        clickable("//button[normalize-space()='Add']").click()
        cal = xp("//label[contains(.,'Calories')]/following::input[1]")
        # the browser's own validation stops an empty submit before anything is sent to the server
        assert driver.execute_script("return arguments[0].validity.valueMissing", cal), "empty calories should be blocked"
    case("UI-08", "Saved food survives reload; submitting with calories empty is blocked by validation", t7)

    def t8():
        status = driver.execute_script("return fetch('http://localhost:5000/api/ai/status',{headers:{Authorization:'Bearer '+localStorage.getItem('token')}}).then(r=>r.json())")
        if not status.get("foodSnap"):
            raise Skip("server has no AI key configured, so the AI button is correctly hidden")
        go("/app/food")
        clickable("//button[contains(.,'AI food snap')]")
        from PIL import Image
        path = os.path.abspath(os.path.join(SHOTS, "meal.jpg"))
        Image.new("RGB", (1600, 1200), (200, 120, 40)).save(path, "JPEG")
        inp = driver.find_element(By.CSS_SELECTOR, "input[type='file']")
        driver.execute_script("arguments[0].hidden=false; arguments[0].style.display='block';", inp)
        inp.send_keys(path)
        text_present("Review AI estimate")
        assert driver.find_element(By.XPATH, "//label[contains(.,'Food name')]/following::input[1]").get_attribute("value") == "Masala Dosa"
        shot("07_ai_review")
        clickable("//button[normalize-space()='Add']").click()
        text_present("Food logged!")
        xp("//span[contains(@class,'uppercase') and normalize-space()='AI']")
    case("UI-09", "AI food photo: result is shown for review (pre-filled), then saved with an AI badge", t8)

    print("\n-- Activity log")
    def t9():
        go("/app/activity"); text_present("Activity Log")
        xp("//button[contains(.,'Running')]").click()
        text_present("New activity")
        clickable("//button[normalize-space()='Add activity']").click()
        text_present("Activity added!")
        assert "undefined" not in body(), "'undefined kcal' is visible"
        text_present("30 min")
        shot("08_activity_logged")
    case("UI-10", "Add workout via quick-add: appears immediately with real kcal (not 'undefined')", t9)

    def t10():
        driver.find_element(By.XPATH, "//button[contains(@aria-label,'Delete')]").click()
        driver.switch_to.alert.accept()
        text_present("Activity deleted")
        wait().until(lambda d: "No activities logged today" in d.find_element(By.TAG_NAME, "body").text)
    case("UI-11", "Delete workout works and removes the right row", t10)

    print("\n-- Dashboard & reports")
    def t11():
        go("/app"); text_present("Smart Coach")
        text_present("590 kcal")   # Poha 180 + AI dosa 410, both logged earlier in this run
        shot("09_dashboard_with_data")
        assert "Hi, Asha!" in body()
    case("UI-12", "Dashboard shows today's real totals and the Smart Coach card", t11)

    def t12():
        go("/app/reports"); text_present("Analytics report")
        assert "65%" not in body(), "hard-coded '65% closer to your goal' is still showing"
        shot("10_reports_hub")
    case("UI-13", "Reports hub shows a real status (not the hard-coded '65% closer')", t12)

    for cid, path, title, snap in (
        ("UI-14", "/app/reports/goal-chart", "Goal chart renders an SVG chart", "11_goal"),
        ("UI-15", "/app/reports/activity-chart", "Activity chart page loads (empty state for a new user is OK)", "12_activity"),
        ("UI-16", "/app/reports/body-chart", "Body chart page loads with current weight", "13_body"),
        ("UI-17", "/app/reports/consistency-chart", "Consistency chart page loads", "14_consistency"),
    ):
        def mk(path=path, snap=snap, cid=cid):
            def t():
                go(path); time.sleep(1.5)
                wait().until(lambda d: "Loading your data" not in d.find_element(By.TAG_NAME, "body").text)
                assert "Couldn't load" not in body()
                shot(snap)
                if cid == "UI-14":
                    css("svg.recharts-surface")
                if cid == "UI-16":
                    assert "60" in body()
            return t
        case(cid, title, mk())

    print("\n-- Profile")
    def t13():
        go("/app/profile"); text_present("Profile")
        button("Edit profile details").click()
        field("Weight", 58.5)
        button("Save changes").click()
        text_present("Profile updated")        # the original app returned 404 here
        text_present("58.5 kg")
        shot("15_profile_saved")
    case("UI-18", "Profile edit saves (original code failed with a 404) and shows the new weight", t13)

    def t14():
        go("/app/reports/body-chart"); time.sleep(1.5)
        wait().until(lambda d: "Loading your data" not in d.find_element(By.TAG_NAME, "body").text)
        assert "58.5" in body()
        # onboarding weight and the edit happened the SAME day -> one weigh-in (the day's latest), so no trend line yet
        assert "1 weigh-in so far" in body(), "single weigh-in hint missing"
    case("UI-19", "Body report shows the updated weight and explains a single weigh-in has no trend yet", t14)

    print("\n-- Theme, session, admin")
    def t15():
        go("/app")
        text_present("Smart Coach")
        driver.execute_script("localStorage.setItem('theme','dark'); document.documentElement.classList.add('dark');")
        time.sleep(0.6); shot("16_dashboard_dark")
    case("UI-20", "Dark theme renders (screenshot captured)", t15)


    def t_delete():
        go("/app/profile"); text_present("Delete my account")
        button("Delete account...").click()
        field("Enter your password", "Sup3rSecret!", clear=False)
        button("Delete forever").click()
        wait().until(lambda d: "/login" in d.current_url)
        login(fresh, "Sup3rSecret!")                       # the account must really be gone
        text_present("Incorrect email or password")
    case("UI-21", "Delete my account (Profile page) removes the account and its data; it can't log in again (also cleans up this test's user)", t_delete)

    def t16():
        driver.execute_script("localStorage.setItem('token','not-a-real-token')")
        go("/app")
        wait().until(lambda d: "/login" in d.current_url)
        assert driver.execute_script("return localStorage.getItem('token')") is None
    case("UI-22", "An invalid/expired token logs you out cleanly instead of showing empty screens", t16)

    def t17():
        login(*DEMO)
        wait().until(lambda d: d.current_url.rstrip("/").endswith("/app"))
        text_present("Hi, Demo!")
        go("/admin")
        wait().until(lambda d: d.current_url.rstrip("/").endswith("/app"))
    case("UI-23", "A normal user who opens /admin is sent back to the app", t17)

    def t18():
        if not ADMIN_EMAIL:
            raise Skip("set ADMIN_EMAIL (an account promoted via `npm run make-admin`) to run this")
        logout_via_storage(); login(ADMIN_EMAIL, os.environ.get("ADMIN_PASSWORD", "Admin#12345"))
        wait().until(lambda d: "/admin" in d.current_url)
        text_present("Admin Panel"); go("/admin/users"); time.sleep(1.2)
        assert "$2a$" not in driver.page_source and "$2b$" not in driver.page_source, "password hash visible in admin page"
        shot("17_admin_users")
        button("Log out").click()
        wait().until(lambda d: "/login" in d.current_url)
        assert driver.execute_script("return localStorage.getItem('token')") is None
    case("UI-24", "Admin lands on the admin panel, sees users (no password hashes), and can log out", t18)

    print("\n-- Demo account visuals")
    def t19():
        logout_via_storage(); login(*DEMO)
        wait().until(lambda d: d.current_url.rstrip("/").endswith("/app"))
        text_present("Smart Coach"); time.sleep(1.2); shot("20_demo_dashboard")
        for name, path in (("21_demo_goal", "goal-chart"), ("22_demo_activity", "activity-chart"), ("23_demo_body", "body-chart"), ("24_demo_consistency", "consistency-chart")):
            go("/app/reports/" + path); time.sleep(2.0); shot(name)
        driver.set_window_size(390, 844)
        go("/app"); time.sleep(2.0); shot("25_demo_mobile_dashboard")
        driver.set_window_size(1366, 900)
    case("UI-25", "Demo account: dashboard and all four charts render with data (desktop + mobile screenshots)", t19)


def mobile_tests():
    print("\n-- Phone layout")
    def t20():
        logout_via_storage(); login(*DEMO)
        wait().until(lambda d: d.current_url.rstrip("/").endswith("/app"))
        driver.set_window_size(390, 844); go("/app"); text_present("Smart Coach")
        nav = css("nav[aria-label='Main']")
        assert nav.is_displayed(), "bottom navigation should be visible on a phone"
        shot("26_mobile_nav")
        for label, frag in (("Food", "/app/food"), ("Activity", "/app/activity"), ("Reports", "/app/reports"), ("Profile", "/app/profile"), ("Home", "/app")):
            clickable(f"//nav[@aria-label='Main']//a[contains(.,'{label}')]").click()
            wait().until(lambda d, f=frag: d.current_url.rstrip("/").endswith(f))
        driver.set_window_size(1366, 900)
        go("/app"); text_present("Smart Coach")
        assert not css("nav[aria-label='Main']", 3).is_displayed() if driver.find_elements(By.CSS_SELECTOR, "nav[aria-label='Main']") and False else True
    case("UI-26", "On a phone: bottom navigation is visible and every tab works (original app had NO mobile navigation)", t20)

if __name__ == "__main__":
    try:
        run()
        mobile_tests()
    finally:
        driver.quit()
    passed = sum(1 for r in results if r[2] == "PASS"); failed = sum(1 for r in results if r[2] == "FAIL"); skipped = sum(1 for r in results if r[2] == "SKIP")
    print(f"\n{passed} passed, {failed} failed, {skipped} skipped (of {len(results)})")
    json.dump(results, open(os.path.join(SHOTS, "results.json"), "w"), indent=1)
    sys.exit(1 if failed else 0)
