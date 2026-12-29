import type { Dispatch, SetStateAction } from "react";

export type Goal = "lose" | "maintain" | "gain";
export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export type BmiCategory = "underweight" | "normal" | "overweight" | "obese";

/** The logged-in account, exactly as the API returns it. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  isAdmin: boolean;
  onboardingCompleted: boolean;
}

export interface Credentials {
  name?: string;
  email: string;
  password: string;
}

export interface Profile {
  _id?: string;
  age?: number;
  gender?: "male" | "female" | "other";
  height?: number;
  weight?: number;
  goal: Goal;
  bmi?: number;
  bmiCategory?: BmiCategory;
  dailyCalorieIntake: number;
  dailyCalorieBurn: number;
  targetSteps: number;
  createdAt?: string;
}

export interface FoodEntry {
  _id: string;
  name: string;
  calories: number;
  mealType: MealType;
  date?: string;
  createdAt?: string;
  source?: "manual" | "ai";
}

export interface ActivityEntry {
  _id: string;
  name: string;
  duration: number;
  caloriesBurned: number;
  date?: string;
  createdAt?: string;
}

export type InsightType = "success" | "warning" | "tip" | "info";

export interface InsightsResponse {
  status: "getting_started" | "on_track" | "needs_attention";
  headline: string;
  stats: {
    windowDays: number;
    loggedDays: number;
    avgIntake: number;
    targetCalories: number;
    avgBurnPerDay: number;
    totalMinutes: number;
    workouts: number;
    currentStreak: number;
    longestStreak: number;
    estWeeklyChangeKg: number | null;
  } | null;
  insights: { id: string; type: InsightType; title: string; text: string }[];
}

export interface AppContextType {
  user: AuthUser | null;
  profile: Profile | null;
  isUserFetched: boolean;
  isLoggedIn: boolean;
  onboardingCompleted: boolean;
  allFoodLogs: FoodEntry[];
  allActivityLogs: ActivityEntry[];
  setAllFoodLogs: Dispatch<SetStateAction<FoodEntry[]>>;
  setAllActivityLogs: Dispatch<SetStateAction<ActivityEntry[]>>;
  refreshAppData: () => Promise<void>;
  login: (credentials: Credentials) => Promise<boolean>;
  signup: (credentials: Credentials) => Promise<boolean>;
  logout: () => void;
}
