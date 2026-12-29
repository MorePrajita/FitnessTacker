// ONE place for every colour used inside charts (SVG can't use Tailwind classes).
// To re-skin the app, change the brand scale in the @theme block of src/index.css AND `brand` below.
//
// Colour meaning is the same on every screen:
//   amber  = calories EATEN          orchid (brand) = calories BURNED / activity
//   sky    = weight & active minutes slate          = targets / goals
export const palette = {
  brand: "#af33a9", // --color-brand-500
  eaten: "#f59e0b",
  burned: "#af33a9",
  minutes: "#0ea5e9",
  weight: "#0ea5e9",
  bmi: "#af33a9",
  target: "#64748b",
  success: "#16a34a",
  warning: "#f59e0b",
  danger: "#e11d48",
  grid: "rgba(148,163,184,0.28)", // visible on both light and dark cards
  axis: "#64748b",
} as const;
