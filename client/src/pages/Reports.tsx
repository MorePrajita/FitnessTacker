import { Link } from "react-router-dom";
import { Activity, AlertTriangle, CheckCircle2, ChevronRight, Flame, Rocket, Scale, Target } from "lucide-react";
import { useInsights } from "../hooks/useInsights";

const cardClass =
  "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm hover:shadow-md transition-all duration-200 group cursor-pointer";

const cards = [
  { to: "/app/reports/activity-chart", title: "Activity", desc: "Calories burned and active minutes", icon: Activity, color: "text-sky-600 dark:text-sky-400", bgColor: "bg-sky-50 dark:bg-sky-500/10" },
  { to: "/app/reports/body-chart", title: "Body", desc: "Weight and BMI trend", icon: Scale, color: "text-brand-600 dark:text-brand-400", bgColor: "bg-brand-50 dark:bg-brand-500/10" },
  { to: "/app/reports/goal-chart", title: "Goal", desc: "Calories eaten vs your daily target", icon: Target, color: "text-amber-600 dark:text-amber-400", bgColor: "bg-amber-50 dark:bg-amber-500/10" },
  { to: "/app/reports/consistency-chart", title: "Consistency", desc: "Streaks and missed days", icon: Flame, color: "text-amber-600 dark:text-amber-400", bgColor: "bg-amber-50 dark:bg-amber-500/10" },
];

const STATUS = {
  on_track: { Icon: CheckCircle2, title: "On track", box: "bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-500/30", text: "text-green-800 dark:text-green-300", icon: "text-green-600 dark:text-green-400" },
  needs_attention: { Icon: AlertTriangle, title: "Needs attention", box: "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30", text: "text-amber-800 dark:text-amber-300", icon: "text-amber-600 dark:text-amber-400" },
  getting_started: { Icon: Rocket, title: "Getting started", box: "bg-brand-50 dark:bg-brand-500/10 border-brand-100 dark:border-brand-500/30", text: "text-brand-800 dark:text-brand-300", icon: "text-brand-600 dark:text-brand-400" },
} as const;

const Reports = () => {
  const { data, loading } = useInsights();
  const status = STATUS[data?.status ?? "getting_started"];
  const StatusIcon = status.Icon;

  return (
    <div className="p-6 lg:p-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-800 dark:text-white">Analytics report</h2>
          <p className="mt-1 text-slate-500 dark:text-slate-400">Track your progress and fitness insights.</p>
        </div>

        {/* Real weekly status, calculated from your last 7 days of logs. */}
        <div className={`flex items-center gap-3 p-4 border rounded-2xl max-w-md ${status.box}`} aria-live="polite">
          <StatusIcon className={`size-6 shrink-0 ${status.icon}`} aria-hidden="true" />
          <div>
            <p className={`text-sm font-bold ${status.text}`}>{loading ? "Checking your week..." : status.title}</p>
            {!loading && data && <p className={`text-xs ${status.text}`}>{data.headline}</p>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.to} to={card.to} className={cardClass}>
              <div className="flex items-center justify-between mb-4">
                <div className={`size-12 rounded-xl flex items-center justify-center ${card.bgColor} ${card.color}`}>
                  <Icon className="size-6" aria-hidden="true" />
                </div>
                <ChevronRight className="size-5 text-slate-300 group-hover:text-slate-500 transition-colors" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white group-hover:text-brand-600 transition-colors">{card.title}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{card.desc}</p>
            </Link>
          );
        })}
      </div>

      <div className="rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
        <p className="text-slate-500 dark:text-slate-400 italic">Consistency is the key to transformation. Open your Body report to see long-term changes.</p>
      </div>
    </div>
  );
};

export default Reports;
