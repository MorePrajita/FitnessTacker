import { CoffeeIcon, CookieIcon, MoonIcon, SunIcon } from "lucide-react";

export const quickActivities = [
    { name: "Walking", emoji: "🚶", rate: 5 },
    { name: "Running", emoji: "🏃", rate: 11 },
    { name: "Cycling", emoji: "🚴", rate: 8 },
    { name: "Swimming", emoji: "🏊", rate: 10 },
    { name: "Yoga", emoji: "🧘", rate: 4 },
    { name: "Weight Training", emoji: "🏋️", rate: 6 },
];

export const mealTypeOptions = [
    { value: "breakfast", label: "🌅 Breakfast" },
    { value: "lunch", label: "☀️ Lunch" },
    { value: "dinner", label: "🌙 Dinner" },
    { value: "snack", label: "🍪 Snack" },
];

export const quickActivitiesFoodLog = [
    { name: "breakfast", emoji: "🌮" },
    { name: "lunch", emoji: "🌅" },
    { name: "dinner", emoji: "🌙" },
    { name: "snack", emoji: "🍪" },
];

export const mealColors = {
    breakfast: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    lunch: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    dinner: "bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300",
    snack: "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200",
};

export const mealIcons = {
    breakfast: CoffeeIcon,
    lunch: SunIcon,
    dinner: MoonIcon,
    snack: CookieIcon,
};

export const goalOptions = [
    { value: "lose", label: "Lose Weight" },
    { value: "maintain", label: "Maintain Weight" },
    { value: "gain", label: "Gain Muscle" },
];

export const goalLabels = {
    lose: "Lose Weight",
    maintain: "Maintain Weight",
    gain: "Gain Muscle",
};

export const ageRanges = [
    { max: 15, maintain: 2500, burn: 600 },
    { max: 18, maintain: 2550, burn: 600 },
    { max: 21, maintain: 2500, burn: 550 },
    { max: 24, maintain: 2450, burn: 550 },
    { max: 27, maintain: 2400, burn: 525 },
    { max: 30, maintain: 2350, burn: 500 },
    { max: 33, maintain: 2300, burn: 475 },
    { max: 36, maintain: 2250, burn: 475 },
    { max: 39, maintain: 2200, burn: 450 },
    { max: 42, maintain: 2150, burn: 450 },
    { max: 45, maintain: 2100, burn: 425 },
    { max: 48, maintain: 2050, burn: 425 },
    { max: 51, maintain: 2000, burn: 400 },
    { max: 54, maintain: 1950, burn: 400 },
    { max: 57, maintain: 1900, burn: 375 },
    { max: 60, maintain: 1850, burn: 375 },
    { max: 63, maintain: 1800, burn: 350 },
    { max: 66, maintain: 1750, burn: 350 },
    { max: 69, maintain: 1700, burn: 325 },
    { max: 72, maintain: 1650, burn: 325 },
    { max: 75, maintain: 1600, burn: 300 },
    { max: 120, maintain: 1500, burn: 300 },
];

export const getMotivationalMessage = (caloriesConsumed: number, activeMinutes: number, DAILY_CALORIE_LIMIT: number) => {
    const percentage = (caloriesConsumed / DAILY_CALORIE_LIMIT) * 100;

    if (caloriesConsumed === 0 && activeMinutes === 0) {
        return { text: "Ready to crush today? Start logging!", emoji: "💪" };
    }
    if (percentage > 100) {
        return { text: "Over limit, but tomorrow is a new day!", emoji: "🌅" };
    }
    if (percentage >= 80) {
        return { text: "Almost at your limit, stay mindful!", emoji: "⚡" };
    }
    if (activeMinutes >= 30) {
        return { text: "Great workout today! Keep it up!", emoji: "🔥" };
    }
    if (percentage >= 50) {
        return { text: "You're doing great, keep going!", emoji: "✨" };
    }
    return { text: "Every step counts. You've got this!", emoji: "🚀" };
};
