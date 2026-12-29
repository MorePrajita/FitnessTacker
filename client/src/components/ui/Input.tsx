import { useId } from "react";
import type { HTMLInputTypeAttribute, ChangeEvent } from "react";
import { cn } from "../../utils/cn";

interface InputProps {
  label?: string;
  type?: HTMLInputTypeAttribute;
  value: string | number;
  onChange: (value: string | number) => void;
  placeholder?: string;
  className?: string;
  required?: boolean;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  maxLength?: number;
  autoComplete?: string;
}

// Works in both themes: light by default, dark inside any element with the `dark` class.
export default function Input({
  label,
  type = "text",
  value,
  onChange,
  placeholder = "",
  className = "",
  required = false,
  min,
  max,
  step,
  maxLength,
  autoComplete,
}: InputProps) {
  const id = useId();

  // Always hand the parent a string; it converts to a number when it needs to
  // (avoids problems with leading zeros and empty fields).
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value);

  return (
    <div className="w-full space-y-2">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-slate-700 dark:text-slate-300 ml-1">
          {label}
          {required && <span className="text-red-500 ml-1" aria-hidden="true">*</span>}
        </label>
      )}
      <input
        id={id}
        type={type}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        required={required}
        min={min}
        max={max}
        step={step}
        maxLength={maxLength}
        autoComplete={autoComplete}
        className={cn(
          "w-full px-4 py-3 rounded-xl border transition-all duration-200 outline-none",
          "border-slate-300 bg-white text-slate-900 placeholder-slate-400",
          "dark:border-slate-700 dark:bg-slate-800/50 dark:text-white dark:placeholder-slate-500",
          "focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500",
          className
        )}
      />
    </div>
  );
}
