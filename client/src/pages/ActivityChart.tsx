import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ReportShell, { InsightBox, StatCard } from "../components/ReportShell";
import { chartCard, tooltipStyle } from "../components/reportStyles";
import { useReport } from "../hooks/useReport";
import { palette } from "../theme/palette";
import { formatShort } from "../utils/date";

interface ActivityPoint {
  date: string;
  caloriesBurned: number;
  minutes: number;
  workouts: number;
}
interface ActivityReport {
  trend: ActivityPoint[];
  summary: { totalBurned: number; totalMinutes: number; totalWorkouts: number; activeDays: number; avgBurnPerActiveDay: number; bestDay: { date: string; caloriesBurned: number } | null };
}

export default function ActivityChart() {
  const { data, loading, error, reload } = useReport<ActivityReport>("activity", 14);
  const trend = data?.trend ?? [];
  // Rest days have no minutes at all (null), so the line is not drawn across them.
  const chartData = trend.map((d) => ({ ...d, minutes: d.minutes > 0 ? d.minutes : null }));
  const s = data?.summary;
  const hasActivity = !!s && s.totalWorkouts > 0;

  return (
    <ReportShell
      title="Activity report"
      subtitle="Calories burned and active minutes per day (last 14 days)."
      loading={loading}
      error={error}
      onRetry={reload}
      isEmpty={!hasActivity}
      emptyMessage="No workouts in the last 14 days. Log an activity to see your chart."
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total burned" value={s?.totalBurned ?? 0} unit="kcal" />
        <StatCard label="Active days" value={s?.activeDays ?? 0} unit="of 14" tone="text-sky-600 dark:text-sky-400" />
        <StatCard label="Active minutes" value={s?.totalMinutes ?? 0} unit="min" tone="text-sky-600 dark:text-sky-400" />
        <StatCard label="Best day" value={s?.bestDay?.caloriesBurned ?? 0} unit={s?.bestDay ? `kcal, ${formatShort(s.bestDay.date)}` : "kcal"} />
      </div>

      <div className={chartCard}>
        <div style={{ width: "100%", height: 350 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.grid} />
              <XAxis dataKey="date" tickFormatter={formatShort} axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 11 }} interval="preserveStartEnd" minTickGap={18} />
              <YAxis yAxisId="kcal" axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 12 }} />
              <YAxis yAxisId="min" orientation="right" axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 12 }} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(148,163,184,0.12)" }} labelFormatter={(d) => formatShort(String(d))} />
              <Legend verticalAlign="top" align="right" height={36} />
              <Bar yAxisId="kcal" name="Calories burned" dataKey="caloriesBurned" fill={palette.burned} radius={[4, 4, 0, 0]} barSize={18} />
              <Line yAxisId="min" name="Active minutes" dataKey="minutes" stroke={palette.minutes} strokeWidth={2} dot={{ r: 4, fill: palette.minutes }} activeDot={{ r: 6 }} type="linear" connectNulls={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <InsightBox>
          {s && s.activeDays > 0
            ? `You were active on ${s.activeDays} of the last 14 days, averaging ${s.avgBurnPerActiveDay} kcal on those days.`
            : "Log a workout to start building your activity history."}
        </InsightBox>
      </div>
    </ReportShell>
  );
}
