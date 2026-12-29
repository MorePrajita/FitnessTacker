// Date helpers. The whole app stores "calendar days" as plain YYYY-MM-DD strings
// that come from the USER'S local clock. This avoids the classic bug where a
// meal logged at 1 AM in India (UTC+5:30) is filed under "yesterday" in UTC.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateStr(s) {
  if (typeof s !== "string" || !DATE_RE.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Today's date (YYYY-MM-DD) in the given IANA timezone. */
function todayInTz(tz = "UTC") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Add (or subtract) days from a YYYY-MM-DD string. */
function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Array of `days` dates ending at `end` (inclusive), oldest first. */
function dateRange(end, days) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) out.push(addDays(end, -i));
  return out;
}

/** Latest calendar date that exists anywhere on Earth right now (UTC+14). */
function latestPossibleDate() {
  return todayInTz("Pacific/Kiritimati");
}

module.exports = { isValidDateStr, todayInTz, addDays, dateRange, latestPossibleDate };
