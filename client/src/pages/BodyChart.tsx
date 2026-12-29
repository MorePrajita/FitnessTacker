import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ReportShell, { InsightBox, StatCard } from "../components/ReportShell";
import { chartCard, tooltipStyle } from "../components/reportStyles";
import { useReport } from "../hooks/useReport";
import { palette } from "../theme/palette";
import { formatShort } from "../utils/date";
import { formatBmi } from "../utils/health";
import type { BmiCategory } from "../types";

interface BodyReport {
  trend: { date: string; weight: number; bmi?: number }[];
  summary: { currentWeight: number; startWeight: number; change: number; bmi: number | null; bmiCategory: BmiCategory | null; entries: number } | null;
}

// WHO adult BMI categories
const CATEGORY: Record<BmiCategory, { label: string; tone: string; note: string }> = {
  underweight: { label: "Underweight", tone: "text-sky-600 dark:text-sky-400", note: "Below the healthy BMI range (under 18.5)." },
  normal: { label: "Healthy range", tone: "text-green-600 dark:text-green-400", note: "Within the healthy BMI range (18.5 to 24.9)." },
  overweight: { label: "Overweight", tone: "text-amber-600 dark:text-amber-400", note: "Above the healthy BMI range (25 to 29.9)." },
  obese: { label: "Obese range", tone: "text-red-600 dark:text-red-400", note: "Well above the healthy BMI range (30 or more)." },
};

export default function BodyChart() {
  const { data, loading, error, reload } = useReport<BodyReport>("body", 180);
  const trend = data?.trend ?? [];
  const s = data?.summary;
  const cat = s?.bmiCategory ? CATEGORY[s.bmiCategory] : null;

  return (
    <ReportShell
      title="Body report"
      subtitle="Your weight and BMI over time (last 6 months)."
      loading={loading}
      error={error}
      onRetry={reload}
      isEmpty={!s}
      emptyMessage="No body data yet. Add your weight in your Profile to start tracking."
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Current weight" value={s?.currentWeight ?? "--"} unit="kg" tone="text-sky-600 dark:text-sky-400" />
        <StatCard
          label="Change"
          value={s ? `${s.change > 0 ? "+" : ""}${s.change}` : "--"}
          unit="kg"
          tone={!s || s.change === 0 ? "text-slate-700 dark:text-slate-200" : "text-brand-600 dark:text-brand-400"}
        />
        <StatCard label="BMI" value={s?.bmi != null ? formatBmi(s.bmi) : "--"} tone="text-brand-600 dark:text-brand-400" />
        <StatCard label="Health status" value={<span className={`text-lg ${cat?.tone ?? ""}`}>{cat?.label ?? "--"}</span>} />
      </div>

      <div className={chartCard}>
        {trend.length < 2 && (
          <p className="mb-3 rounded-lg bg-sky-50 dark:bg-sky-500/10 p-3 text-sm text-sky-800 dark:text-sky-200">
            You have {trend.length} weigh-in so far. Update your weight in your Profile whenever you weigh yourself, and your trend line will appear here.
          </p>
        )}
        <div style={{ width: "100%", height: 350 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.grid} />
              <XAxis dataKey="date" tickFormatter={formatShort} axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 11 }} minTickGap={24} />
              {/* Weight (kg) and BMI live on separate axes: they have very different ranges. */}
              <YAxis yAxisId="w" domain={["dataMin - 2", "dataMax + 2"]} allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 12 }} />
              <YAxis yAxisId="b" orientation="right" domain={["dataMin - 1", "dataMax + 1"]} allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 12 }} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(d) => formatShort(String(d))} />
              <Legend verticalAlign="top" align="right" height={36} />
              <Line yAxisId="w" name="Weight (kg)" dataKey="weight" stroke={palette.weight} strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} type="monotone" />
              <Line yAxisId="b" name="BMI" dataKey="bmi" stroke={palette.bmi} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3 }} type="monotone" />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <InsightBox>{cat ? cat.note : "Add your height and weight in your Profile to see your BMI."} BMI is a general guide and doesn't account for muscle mass.</InsightBox>
      </div>
    </ReportShell>
  );
}
