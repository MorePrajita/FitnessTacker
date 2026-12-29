import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAppContext } from "../context/AppContext";
import { palette } from "../theme/palette";
import { addDays, entryDate, formatShort, formatWeekday, localDateStr } from "../utils/date";

interface DayPoint {
  date: string;
  name: string;
  Eaten: number;
  Burned: number;
}

/** Last 7 days of calories eaten vs burned, built from the logs already loaded for the dashboard. */
const CaloriesChart = () => {
  const { allActivityLogs, allFoodLogs, profile } = useAppContext();
  const target = profile?.dailyCalorieIntake;

  const data = useMemo<DayPoint[]>(() => {
    const today = localDateStr();
    const eaten = new Map<string, number>();
    const burned = new Map<string, number>();
    for (const f of allFoodLogs) eaten.set(entryDate(f), (eaten.get(entryDate(f)) ?? 0) + f.calories);
    for (const a of allActivityLogs) burned.set(entryDate(a), (burned.get(entryDate(a)) ?? 0) + a.caloriesBurned);

    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today, i - 6);
      return { date, name: formatWeekday(date), Eaten: eaten.get(date) ?? 0, Burned: burned.get(date) ?? 0 };
    });
  }, [allFoodLogs, allActivityLogs]);

  const hasData = data.some((d) => d.Eaten > 0 || d.Burned > 0);

  return (
    <div className="relative w-full h-[300px] min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={palette.grid} />
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 12 }} />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: palette.axis, fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: "rgba(148,163,184,0.12)" }}
            labelFormatter={(_label, payload) => (payload?.[0]?.payload ? formatShort((payload[0].payload as DayPoint).date) : "")}
            formatter={(value) => [`${value} kcal`]}
          />
          <Legend iconType="circle" wrapperStyle={{ paddingTop: "10px" }} />
          {target ? <ReferenceLine y={target} stroke={palette.target} strokeDasharray="5 4" label={{ value: "Target", position: "insideTopRight", fill: palette.target, fontSize: 11 }} /> : null}
          <Bar dataKey="Eaten" fill={palette.eaten} radius={[4, 4, 0, 0]} barSize={14} />
          <Bar dataKey="Burned" fill={palette.burned} radius={[4, 4, 0, 0]} barSize={14} />
        </BarChart>
      </ResponsiveContainer>
      {!hasData && (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-slate-400 pointer-events-none">
          Log a meal or workout to see your week here.
        </p>
      )}
    </div>
  );
};

export default CaloriesChart;
