import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ReportShell, { InsightBox, StatCard } from "../components/ReportShell";
import { chartCard, tooltipStyle } from "../components/reportStyles";
import { useReport } from "../hooks/useReport";
import { palette } from "../theme/palette";
import { formatShort } from "../utils/date";

interface ConsistencyReport {
  trend: { date: string; meals: number; workouts: number; logs: number }[];
  summary: { windowDays: number; activeDays: number; totalEntries: number; currentStreak: number; longestStreak: number; completionRate: number };
}

export default function ConsistencyChart() {
  const { data, loading, error, reload } = useReport<ConsistencyReport>("consistency", 30);
  const trend = data?.trend ?? [];
  const s = data?.summary;

  const message = !s
    ? ""
    : s.activeDays === 0
      ? "Nothing logged in the last 30 days. Log a meal or workout today to start a streak."
      : s.completionRate >= 80
        ? `Excellent: you logged on ${s.activeDays} of the last ${s.windowDays} days (${s.completionRate}%). Consistency like this makes your other reports much more accurate.`
        : s.completionRate >= 50
          ? `Good progress: you logged on ${s.activeDays} of the last ${s.windowDays} days (${s.completionRate}%). Try logging right after each meal to close the gaps.`
          : `You logged on ${s.activeDays} of the last ${s.windowDays} days (${s.completionRate}%). A small daily habit, even just one meal, will build your streak quickly.`;

  return (
    <ReportShell
      title="Consistency report"
      subtitle="How often you log meals and workouts (last 30 days, including days you missed)."
      loading={loading}
      error={error}
      onRetry={reload}
      isEmpty={!s || s.activeDays === 0}
      emptyMessage="Nothing logged in the last 30 days. Log a meal or workout to start your streak."
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active days" value={s?.activeDays ?? 0} unit={`of ${s?.windowDays ?? 30}`} />
        <StatCard label="Current streak" value={s?.currentStreak ?? 0} unit="days" tone="text-amber-600 dark:text-amber-400" />
        <StatCard label="Longest streak" value={s?.longestStreak ?? 0} unit="days" tone="text-amber-600 dark:text-amber-400" />
        <StatCard label="Completion" value={s?.completionRate ?? 0} unit="%" tone="text-sky-600 dark:text-sky-400" />
      </div>

      <div className={chartCard}>
        <div style={{ width: "100%", height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="logsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={palette.brand} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={palette.brand} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.grid} />
              <XAxis dataKey="date" tickFormatter={formatShort} axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 11 }} minTickGap={24} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 12 }} />
              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={(d) => formatShort(String(d))}
                formatter={(v, name) => [v, name === "logs" ? "Entries logged" : String(name)]}
              />
              <Area type="monotone" dataKey="logs" name="logs" stroke={palette.brand} strokeWidth={2} fill="url(#logsFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <InsightBox>{message}</InsightBox>
      </div>
    </ReportShell>
  );
}
