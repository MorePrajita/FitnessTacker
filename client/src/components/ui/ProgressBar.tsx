interface ProgressBarProps {
  value: number;
  max?: number;
  className?: string;
  /** Tailwind background class for the filled part (default: brand colour). */
  color?: string;
  /** Accessible name, e.g. "Calories eaten today". */
  label?: string;
  /** Turn red when value exceeds max. Set false for goals where exceeding is good (e.g. calories burned). */
  overLimitIsBad?: boolean;
}

export default function ProgressBar({ value, max = 100, className = "", color = "bg-brand-500", label, overLimitIsBad = true }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const percentage = Math.max(0, Math.min(Math.round((value / safeMax) * 100), 100));
  const isOverLimit = overLimitIsBad && value > safeMax;

  return (
    <div className={`space-y-2 ${className}`}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.min(value, safeMax)}
        className="w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden h-3"
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${isOverLimit ? "bg-red-500" : color}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
