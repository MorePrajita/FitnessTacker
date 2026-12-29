import { AlertTriangleIcon, CheckCircle2Icon, InfoIcon, LightbulbIcon, SparklesIcon, FlameIcon } from "lucide-react";
import type { ReactNode } from "react";
import Card from "./ui/Card";
import type { InsightType, InsightsResponse } from "../types";

const STYLE: Record<InsightType, { icon: ReactNode; box: string }> = {
  success: { icon: <CheckCircle2Icon className="size-5 text-green-600 dark:text-green-400" />, box: "bg-green-50 dark:bg-green-500/10" },
  warning: { icon: <AlertTriangleIcon className="size-5 text-amber-600 dark:text-amber-400" />, box: "bg-amber-50 dark:bg-amber-500/10" },
  tip: { icon: <LightbulbIcon className="size-5 text-brand-600 dark:text-brand-400" />, box: "bg-brand-50 dark:bg-brand-500/10" },
  info: { icon: <InfoIcon className="size-5 text-sky-600 dark:text-sky-400" />, box: "bg-sky-50 dark:bg-sky-500/10" },
};

interface Props {
  data: InsightsResponse | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}

export default function InsightsCard({ data, loading, error, onRetry }: Props) {
  return (
    <Card className="md:col-span-2">
      <div className="flex items-center gap-2 mb-1">
        <SparklesIcon className="size-5 text-brand-500" aria-hidden="true" />
        <h3 className="font-bold text-slate-800 dark:text-white">Smart Coach</h3>
        <span className="ml-auto text-[11px] text-slate-400">Based on your last 7 days</span>
      </div>

      {loading && (
        <div className="space-y-3 mt-4" aria-busy="true" aria-label="Loading insights">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="mt-4 text-sm text-slate-500 dark:text-slate-400">
          Couldn't load your insights.{" "}
          <button onClick={onRetry} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
            Try again
          </button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">{data.headline}</p>

          {data.stats && data.stats.currentStreak > 0 && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              <FlameIcon className="size-3.5" aria-hidden="true" /> {data.stats.currentStreak}-day logging streak
            </p>
          )}

          {data.insights.length > 0 && (
            <ul className="mt-4 space-y-2">
              {data.insights.map((item) => (
                <li key={item.id} className={`flex gap-3 rounded-xl p-3 ${STYLE[item.type].box}`}>
                  <span className="mt-0.5 shrink-0">{STYLE[item.type].icon}</span>
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-white">{item.title}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{item.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-4 text-[11px] text-slate-400">
            Insights are calculated from your own logs using standard formulas. Estimates only, not medical advice.
          </p>
        </>
      )}
    </Card>
  );
}
