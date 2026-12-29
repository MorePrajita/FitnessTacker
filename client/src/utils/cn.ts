import { clsx } from "clsx";
import type { ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Join class names AND resolve Tailwind conflicts, so a caller's `bg-slate-800` really replaces the
 * component's default `bg-white` (plain string concatenation leaves both, and the winner is arbitrary).
 */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
