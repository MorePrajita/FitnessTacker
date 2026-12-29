import { useEffect, useMemo } from "react";
import { Activity, FlameIcon, HamburgerIcon, ScaleIcon, TrendingUpIcon, ZapIcon } from "lucide-react";
import { getMotivationalMessage, goalLabels } from "../assets/assets";
import { useAppContext } from "../context/AppContext";
import { useInsights } from "../hooks/useInsights";
import Card from "../components/ui/Card";
import ProgressBar from "../components/ui/ProgressBar";
import CaloriesChart from "../components/CaloriesChart";
import InsightsCard from "../components/InsightsCard";
import { entryDate, localDateStr } from "../utils/date";
import { formatBmi } from "../utils/health";

const BMI_STYLE: Record<string, string> = {
  underweight: "text-sky-600 dark:text-sky-400",
  normal: "text-green-600 dark:text-green-400",
  overweight: "text-amber-600 dark:text-amber-400",
  obese: "text-red-600 dark:text-red-400",
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const Dashboard = () => {
  const { user, profile, allActivityLogs, allFoodLogs, refreshAppData } = useAppContext();
  const insights = useInsights();

  // Pull fresh data whenever the dashboard is opened.
  useEffect(() => {
    void refreshAppData();
  }, [refreshAppData]);

  const today = localDateStr();
  const todayFood = useMemo(() => allFoodLogs.filter((f) => entryDate(f) === today), [allFoodLogs, today]);
  const todayActivities = useMemo(() => allActivityLogs.filter((a) => entryDate(a) === today), [allActivityLogs, today]);

  const calorieTarget = profile?.dailyCalorieIntake || 2000;
  const burnGoal = profile?.dailyCalorieBurn || 400;

  const totalCalories = todayFood.reduce((sum, item) => sum + item.calories, 0);
  const remaining = calorieTarget - totalCalories;
  const activeMinutes = todayActivities.reduce((sum, item) => sum + item.duration, 0);
  const totalBurned = todayActivities.reduce((sum, item) => sum + item.caloriesBurned, 0);

  const motivation = useMemo(
    () => getMotivationalMessage(totalCalories, activeMinutes, calorieTarget),
    [totalCalories, activeMinutes, calorieTarget]
  );

  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";

  return (
    <div className="page-container">
      <header className="dashboard-header">
        <p className="text-brand-100 text-sm font-medium uppercase tracking-wider">{greeting()}</p>
        <h1 className="text-3xl font-bold mt-1">Hi, {firstName}!</h1>

        <div className="mt-6 bg-white/15 backdrop-blur-md rounded-2xl p-4 border border-white/25">
          <div className="flex items-center gap-3">
            <span className="text-3xl" role="img" aria-hidden="true">{motivation.emoji}</span>
            <p className="text-white font-medium">{motivation.text}</p>
          </div>
        </div>
      </header>

      <div className="dashboard-grid grid grid-cols-1 md:grid-cols-2 gap-6 p-4">
        {/* Calories + burn */}
        <Card className="shadow-lg md:col-span-2 border-none bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-500/15 flex items-center justify-center">
                <HamburgerIcon className="w-6 h-6 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm text-slate-500">Eaten today</p>
                <p className="text-2xl font-bold text-slate-800 dark:text-white">{totalCalories} kcal</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-500">Target</p>
              <p className="text-2xl font-bold text-slate-800 dark:text-white">{calorieTarget}</p>
            </div>
          </div>
          <ProgressBar value={totalCalories} max={calorieTarget} color="bg-amber-500" label="Calories eaten today" />

          <div className="mt-4 flex justify-between items-center">
            <div
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                remaining >= 0
                  ? "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300"
                  : "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300"
              }`}
            >
              {remaining >= 0 ? `${remaining} kcal left` : `${Math.abs(remaining)} kcal over`}
            </div>
            <span className="text-sm text-slate-400 font-medium">{Math.round((totalCalories / calorieTarget) * 100) || 0}%</span>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 my-6" />

          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-brand-100 dark:bg-brand-500/20 flex items-center justify-center">
                <FlameIcon className="w-6 h-6 text-brand-600 dark:text-brand-300" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm text-slate-500">Burned today</p>
                <p className="text-2xl font-bold text-slate-800 dark:text-white">{totalBurned} kcal</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-500">Burn goal</p>
              <p className="text-2xl font-bold text-slate-800 dark:text-white">{burnGoal}</p>
            </div>
          </div>
          {/* Going past a BURN goal is good news, so this bar never turns red. */}
          <ProgressBar value={totalBurned} max={burnGoal} color="bg-brand-500" label="Calories burned today" overLimitIsBad={false} />
        </Card>

        {/* Smart Coach */}
        <InsightsCard data={insights.data} loading={insights.loading} error={insights.error} onRetry={insights.reload} />

        {/* Quick stats */}
        <div className="grid grid-cols-2 gap-4">
          <Card className="hover:shadow-md transition-shadow">
            <Activity className="w-5 h-5 text-sky-500 mb-2" aria-hidden="true" />
            <p className="text-2xl font-bold text-slate-800 dark:text-white">{activeMinutes}</p>
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-tight">Active mins</p>
          </Card>
          <Card className="hover:shadow-md transition-shadow">
            <ZapIcon className="w-5 h-5 text-brand-500 mb-2" aria-hidden="true" />
            <p className="text-2xl font-bold text-slate-800 dark:text-white">{todayActivities.length}</p>
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-tight">Workouts</p>
          </Card>
        </div>

        {/* Goal */}
        <Card className="bg-slate-800 dark:bg-slate-950 text-white flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center">
            <TrendingUpIcon className="text-brand-300" aria-hidden="true" />
          </div>
          <div>
            <p className="text-slate-400 text-xs font-bold uppercase">Your goal</p>
            <p className="font-bold text-lg">{profile?.goal ? goalLabels[profile.goal] : "Not set"}</p>
          </div>
        </Card>

        {/* Body metrics (BMI is calculated on the server) */}
        <Card className="md:col-span-1">
          <div className="flex items-center gap-3 mb-4">
            <ScaleIcon className="text-brand-500 w-5 h-5" aria-hidden="true" />
            <h3 className="font-bold text-slate-800 dark:text-white">Body metrics</h3>
          </div>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500 font-medium">Weight</span>
              <span className="font-bold text-slate-800 dark:text-white">{profile?.weight ? `${profile.weight} kg` : "--"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500 font-medium">Height</span>
              <span className="font-bold text-slate-800 dark:text-white">{profile?.height ? `${profile.height} cm` : "--"}</span>
            </div>
            {profile?.bmi != null && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                <span className="text-sm font-medium text-slate-500">BMI</span>
                <span className={`text-lg font-black ${BMI_STYLE[profile.bmiCategory ?? "normal"]}`}>
                  {formatBmi(profile.bmi)} <span className="text-xs font-semibold capitalize">({profile.bmiCategory})</span>
                </span>
              </div>
            )}
          </div>
        </Card>

        {/* Weekly chart */}
        <Card className="md:col-span-2 min-h-[350px] flex flex-col">
          <h3 className="font-bold mb-4 text-slate-800 dark:text-white">This week</h3>
          <div className="w-full h-[300px] min-w-0">
            <CaloriesChart />
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
