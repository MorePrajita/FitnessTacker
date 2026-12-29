/**
 * Given an array of booleans (oldest -> newest, one per day), return the
 * current and longest "logged something" streaks.
 * If today has nothing logged YET we do not break the streak - we count
 * back from yesterday, so users aren't punished at 8 AM.
 */
function computeStreaks(flags) {
  let longest = 0;
  let run = 0;
  for (const f of flags) {
    run = f ? run + 1 : 0;
    if (run > longest) longest = run;
  }
  let i = flags.length - 1;
  if (i >= 0 && !flags[i]) i--;
  let current = 0;
  while (i >= 0 && flags[i]) {
    current++;
    i--;
  }
  return { current, longest };
}

const sum = (arr) => arr.reduce((a, b) => a + b, 0);
const round = (n, p = 0) => {
  const f = 10 ** p;
  return Math.round(n * f) / f;
};

module.exports = { computeStreaks, sum, round };
