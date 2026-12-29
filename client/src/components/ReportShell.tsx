import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeftIcon, Loader2Icon } from "lucide-react";

interface Props {
  title: string;
  subtitle: string;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  isEmpty: boolean;
  emptyMessage: string;
  children: ReactNode;
}

/** Common frame for every report page: header, back button, and loading / error / empty states. */
export default function ReportShell({ title, subtitle, loading, error, onRetry, isEmpty, emptyMessage, children }: Props) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-col sm:flex-row">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white">{title}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <button
          onClick={() => navigate("/app/reports")}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-700 transition-colors"
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" /> Back to reports
        </button>
      </div>

      {loading ? (
        <div role="status" className="flex h-64 items-center justify-center gap-3 text-slate-500">
          <Loader2Icon className="size-6 animate-spin text-brand-500" aria-hidden="true" />
          Loading your data...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-slate-500">
          Couldn't load this report.{" "}
          <button onClick={onRetry} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
            Try again
          </button>
        </div>
      ) : isEmpty ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-slate-500">{emptyMessage}</div>
      ) : (
        children
      )}
    </div>
  );
}

export function StatCard({ label, value, unit, tone = "text-brand-600 dark:text-brand-400" }: { label: string; value: ReactNode; unit?: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-900 shadow-sm">
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>
        {value} {unit && <span className="text-sm font-normal text-slate-400">{unit}</span>}
      </p>
    </div>
  );
}

export function InsightBox({ children }: { children: ReactNode }) {
  return (
    <div className="mt-6 p-4 bg-brand-50 dark:bg-brand-500/10 text-brand-800 dark:text-brand-200 rounded-xl border border-brand-100 dark:border-brand-500/20 flex items-start gap-3">
      <span className="text-xl" aria-hidden="true">💡</span>
      <p className="text-sm font-medium">{children}</p>
    </div>
  );
}
