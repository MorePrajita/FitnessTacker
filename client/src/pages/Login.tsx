import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, LockIcon, MailIcon, UserIcon } from "lucide-react";
import { useAppContext } from "../context/AppContext";

type Mode = "login" | "signup";

const Login = () => {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlow, setIsSlow] = useState(false);

  // Navigation after a successful login/signup is handled inside the context.
  const { login, signup } = useAppContext();

  // Free hosting puts servers to sleep; the first request can take ~50s. Tell people why they're waiting.
  useEffect(() => {
    if (!isSubmitting) {
      setIsSlow(false);
      return;
    }
    const timer = setTimeout(() => setIsSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [isSubmitting]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (mode === "login") await login({ email: email.trim(), password });
      else await signup({ name: name.trim(), email: email.trim(), password });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isSignup = mode === "signup";

  return (
    <main className="login-page-container">
      <form onSubmit={handleSubmit} className="login-form" noValidate={false}>
        <Link to="/" className="mb-8 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-500 dark:text-slate-400">
          <ArrowLeftIcon size={14} aria-hidden="true" /> Back to home
        </Link>

        <h1 className="text-3xl font-semibold text-slate-900 dark:text-white">{isSignup ? "Create your account" : "Welcome back"}</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {isSignup ? "Start tracking meals, workouts and progress." : "Sign in to continue tracking."}
        </p>

        {isSignup && (
          <div className="mt-5">
            <label htmlFor="name" className="text-sm font-medium text-slate-700 dark:text-slate-300">Full name</label>
            <div className="relative mt-2">
              <UserIcon aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 size-4.5" />
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} type="text" autoComplete="name" placeholder="Your name" minLength={2} maxLength={60} className="login-input" required />
            </div>
          </div>
        )}

        <div className="mt-4">
          <label htmlFor="email" className="text-sm font-medium text-slate-700 dark:text-slate-300">Email</label>
          <div className="relative mt-2">
            <MailIcon aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 size-4.5" />
            <input id="email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" placeholder="you@example.com" className="login-input" required />
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="password" className="text-sm font-medium text-slate-700 dark:text-slate-300">Password</label>
          <div className="relative mt-2">
            <LockIcon aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 size-4.5" />
            <input
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              type={showPassword ? "text" : "password"}
              autoComplete={isSignup ? "new-password" : "current-password"}
              placeholder={isSignup ? "At least 8 characters" : "Your password"}
              minLength={isSignup ? 8 : undefined}
              maxLength={72}
              className="login-input pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={isSubmitting} className="login-button">
          {isSubmitting ? "Please wait..." : isSignup ? "Create account" : "Sign in"}
        </button>

        {isSlow && (
          <p role="status" className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
            The server is waking up - this can take up to a minute the first time. Thanks for waiting!
          </p>
        )}

        <p className="text-center py-6 text-sm text-slate-500 dark:text-slate-400">
          {isSignup ? "Already have an account? " : "Don't have an account? "}
          <button type="button" onClick={() => setMode(isSignup ? "login" : "signup")} className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            {isSignup ? "Sign in" : "Sign up"}
          </button>
        </p>
      </form>
    </main>
  );
};

export default Login;
