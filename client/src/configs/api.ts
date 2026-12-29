import axios from "axios";

// In production set VITE_API_URL (e.g. https://your-api.onrender.com/api) in your hosting dashboard.
export const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:5000/api";

export const TOKEN_KEY = "token";

const api = axios.create({
  baseURL: API_URL,
  // Free hosting tiers "sleep" and can take ~50s to wake up on the first request.
  timeout: 60000,
});

// Attach the saved token to every request (no per-call headers needed anywhere else).
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the server says our session is invalid/expired, tell the app so it can log out cleanly.
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (res) => res,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const url = error.config?.url || "";
      const isAuthCall = url.startsWith("/auth/login") || url.startsWith("/auth/register");
      if (error.response?.status === 401 && !isAuthCall && localStorage.getItem(TOKEN_KEY)) {
        onUnauthorized?.();
      }
    }
    return Promise.reject(error);
  }
);

/** Turn any thrown error into a friendly sentence for a toast. */
export function errorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (axios.isAxiosError(err)) {
    const serverMessage = (err.response?.data as { message?: string } | undefined)?.message;
    if (serverMessage) return serverMessage;
    if (err.code === "ECONNABORTED") return "The server took too long to respond. If it was asleep, try again in a few seconds.";
    if (!err.response) return "Cannot reach the server. Please check your connection.";
  }
  return fallback;
}

export default api;
