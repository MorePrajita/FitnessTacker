import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ReportShell, { InsightBox, StatCard } from "../components/ReportShell";
import { chartCard, tooltipStyle } from "../components/reportStyles";
import { useReport } from "../hooks/useReport";
import { palette } from "../theme/palette";
import { formatShort, formatWeekday } from "../utils/date";

interface GoalPoint {
  date: string;
  targetCalories: number;
  consumedCalories: number;
  burnedCalories: number;
  targetBurn: number;
}
interface GoalReport {
  trend: GoalPoint[];
  needsOnboarding?: boolean;
  summary?: { goal: string; targetCalories: number; targetBurn: number; loggedDays: number; avgIntake: number; daysOverTarget: number; daysBurnGoalMet: number };
}

export default function GoalChart() {
  const { data, loading, error, reload } = useReport<GoalReport>("goal", 7);
  const trend = data?.trend ?? [];
  const s = data?.summary;

  let insight = "";
  if (s) {
    if (s.loggedDays === 0) insight = "Log your meals to see how you compare with your daily calorie target.";
    else {
      const within = s.loggedDays - s.daysOverTarget;
      insight = `You stayed within your ${s.targetCalories} kcal target on ${within} of ${s.loggedDays} day${s.loggedDays === 1 ? "" : "s"} you logged, and met your ${s.targetBurn} kcal burn goal on ${s.daysBurnGoalMet} of the last 7 days.`;
    }
  }

  return (
    <ReportShell
      title="Goal report"
      subtitle="What you ate and burned each day compared with your targets (last 7 days)."
      loading={loading}
      error={error}
      onRetry={reload}
      isEmpty={!trend.length}
      emptyMessage={data?.needsOnboarding ? "Complete your profile to set calorie goals." : "No goal data yet."}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Daily target" value={s?.targetCalories ?? 0} unit="kcal" />
        <StatCard label="Average intake" value={s?.avgIntake ?? 0} unit="kcal on logged days" tone="text-amber-600 dark:text-amber-400" />
        <StatCard label="Days over target" value={s?.daysOverTarget ?? 0} unit={`of ${s?.loggedDays ?? 0} logged`} tone={s && s.daysOverTarget > 0 ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"} />
      </div>

      <div className={chartCard}>
        <div style={{ width: "100%", height: 350 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={trend} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.grid} />
              <XAxis dataKey="date" tickFormatter={formatWeekday} axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 12 }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 12 }} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(148,163,184,0.12)" }} labelFormatter={(d) => formatShort(String(d))} formatter={(v) => [`${v} kcal`]} />
              <Legend verticalAlign="top" align="right" height={36} />
              <Bar name="Eaten" dataKey="consumedCalories" fill={palette.eaten} radius={[4, 4, 0, 0]} barSize={22} />
              <Bar name="Burned" dataKey="burnedCalories" fill={palette.burned} radius={[4, 4, 0, 0]} barSize={22} />
              <Line name="Calorie target" dataKey="targetCalories" stroke={palette.target} strokeWidth={2} strokeDasharray="6 4" dot={false} type="monotone" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <InsightBox>{insight}</InsightBox>
      </div>
    </ReportShell>
  );
}
