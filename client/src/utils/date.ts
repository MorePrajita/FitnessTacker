// All "calendar days" in the app are plain YYYY-MM-DD strings from the USER'S clock.
// Never use toISOString().split("T")[0] for this: it returns the UTC date, so for
// someone in India a meal logged at 1 AM would be filed under "yesterday".

const pad = (n: number) => String(n).padStart(2, "0");

export const localDateStr = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Parse YYYY-MM-DD as LOCAL midnight (new Date("2026-11-30") would be UTC and can shift a day). */
export const parseDateStr = (s: string): Date => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (s: string, n: number): string => {
  const d = parseDateStr(s);
  d.setDate(d.getDate() + n);
  return localDateStr(d);
};

/** "30 Nov" */
export const formatShort = (s: string): string =>
  parseDateStr(s).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** "Mon" */
export const formatWeekday = (s: string): string =>
  parseDateStr(s).toLocaleDateString("en-IN", { weekday: "short" });

/** Calendar day of a log entry. Entries saved by older versions have no `date`, so fall back to createdAt in local time. */
export const entryDate = (e: { date?: string; createdAt?: string }): string =>
  e.date || (e.createdAt ? localDateStr(new Date(e.createdAt)) : "");
