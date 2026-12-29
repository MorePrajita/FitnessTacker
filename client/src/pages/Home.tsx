import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BarChart3Icon, ChevronLeftIcon, ChevronRightIcon, DumbbellIcon, HeartPulseIcon, SaladIcon, ShieldCheckIcon, SparklesIcon, UtensilsIcon } from "lucide-react";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";

const slides = [
  {
    title: "Track your fitness journey",
    desc: "Log meals, workouts, and daily progress in one clean dashboard.",
    icon: DumbbellIcon,
    image:
      "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1200&q=80",
  },
  {
    title: "Build healthier habits",
    desc: "Stay consistent with smart calorie tracking and activity insights.",
    icon: HeartPulseIcon,
    image:
      "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1200&q=80",
  },
  {
    title: "See your progress clearly",
    desc: "A simple, modern fitness experience designed to keep you motivated.",
    icon: SaladIcon,
    image:
      "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80",
  },
];

const steps = [
  { title: "Set your baseline", text: "Enter your age, height and weight. FitTrack works out your BMI and a personal daily calorie target." },
  { title: "Log meals and workouts", text: "Add food by name and log workouts in a few taps. Your dashboard updates instantly." },
  { title: "See what is working", text: "Charts and the Smart Coach turn your logs into trends, streaks and plain-language tips." },
];

const features = [
  { icon: SparklesIcon, title: "Smart Coach", text: "Weekly insights from your own data: calorie target, activity versus the WHO guideline, and your logging streak." },
  { icon: BarChart3Icon, title: "Progress charts", text: "Activity, weight and BMI, goal and consistency reports, all built from what you log." },
  { icon: UtensilsIcon, title: "Quick logging", text: "Quick-add buttons and calorie suggestions for common Indian and everyday foods." },
  { icon: ShieldCheckIcon, title: "Your data, your control", text: "Delete your account and everything you logged at any time from your profile." },
];

const Home = () => {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const slide = slides[index];
  const SlideIcon = slide.icon;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white pt-0">
      <header className="max-w-7xl mx-auto px-4 py-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-brand-500 flex items-center justify-center shadow-lg shadow-brand-500/20">
            <DumbbellIcon className="size-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight">FitTrack</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Smart fitness for every day
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate("/login")}
          >
            Login
          </Button>
          <Button type="button" onClick={() => navigate("/login")}>
            Sign Up
          </Button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pb-12">
        <div className="grid lg:grid-cols-2 gap-8 items-center mt-6">
          <section>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300 text-sm font-medium">
              <HeartPulseIcon className="size-4" />
              Track. Train. Transform.
            </div>

            <h2 className="mt-5 text-4xl md:text-5xl font-bold tracking-tight">
              Your fitness journey starts here.
            </h2>

            <p className="mt-4 text-base md:text-lg text-slate-600 dark:text-slate-300 max-w-xl">
              Log meals, track workouts, and stay motivated with a clean dashboard that helps you build healthier habits every day.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row gap-4">
              <Button type="button" onClick={() => navigate("/login")}>
                Get Started
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate("/login")}
              >
                Already have an account?
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-10">
              <Card>
                <p className="text-xs text-slate-500 dark:text-slate-400">Meals</p>
                <p className="text-2xl font-bold text-brand-600 dark:text-brand-400">Log</p>
              </Card>
              <Card>
                <p className="text-xs text-slate-500 dark:text-slate-400">Workouts</p>
                <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">Track</p>
              </Card>
              <Card>
                <p className="text-xs text-slate-500 dark:text-slate-400">Goals</p>
                <p className="text-2xl font-bold text-slate-800 dark:text-white">Grow</p>
              </Card>
            </div>
          </section>

          <section className="relative">
            <Card className="overflow-hidden p-0">
              <div className="relative min-h-[420px]">
                <img
                  src={slide.image}
                  alt={slide.title}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

                <div className="absolute inset-x-0 bottom-0 p-6 md:p-8 text-white">
                  <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center mb-4">
                    <SlideIcon className="size-7 text-white" />
                  </div>
                  <h3 className="text-2xl md:text-3xl font-bold">
                    {slide.title}
                  </h3>
                  <p className="mt-2 text-sm md:text-base text-white/85 max-w-md">
                    {slide.desc}
                  </p>

                  <div className="flex items-center gap-3 mt-6">
                    <button
                      onClick={() =>
                        setIndex((prev) => (prev - 1 + slides.length) % slides.length)
                      }
                      aria-label="Previous slide"
                      className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center hover:bg-white/25 transition"
                    >
                      <ChevronLeftIcon className="size-5" />
                    </button>

                    <div className="flex items-center gap-2">
                      {slides.map((_, i) => (
                        <span
                          key={i}
                          className={`h-2 rounded-full transition-all ${
                            i === index ? "w-7 bg-white" : "w-2 bg-white/50 pt-0"
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      onClick={() =>
                        setIndex((prev) => (prev + 1) % slides.length)
                      }
                      aria-label="Next slide"
                      className="w-10 h-10 rounded-full bg-white/15 backdrop-blur-md flex items-center justify-center hover:bg-white/25 transition pt-0"
                    >
                      <ChevronRightIcon className="size-5" />
                    </button>
                  </div>
                </div>
              </div>
            </Card>
          </section>
        </div>
      </main>

      <section className="max-w-7xl mx-auto px-4 pb-16" aria-labelledby="how-it-works">
        <h2 id="how-it-works" className="text-2xl md:text-3xl font-bold tracking-tight">How it works</h2>
        <ol className="mt-6 grid md:grid-cols-3 gap-4">
          {steps.map((step, i) => (
            <li key={step.title}>
              <Card className="h-full">
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-brand-500 text-white font-bold">{i + 1}</span>
                <h3 className="mt-4 font-bold text-slate-800 dark:text-white">{step.title}</h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{step.text}</p>
              </Card>
            </li>
          ))}
        </ol>

        <h2 className="mt-14 text-2xl md:text-3xl font-bold tracking-tight">What's inside</h2>
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {features.map(({ icon: Icon, title, text }) => (
            <Card key={title}>
              <Icon className="size-6 text-brand-500" aria-hidden="true" />
              <h3 className="mt-3 font-bold text-slate-800 dark:text-white">{title}</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{text}</p>
            </Card>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-slate-500 dark:text-slate-400">
          <p>FitTrack &middot; a fitness tracking web app built with React, Express and MongoDB.</p>
          <a href="https://github.com/MorePrajita/FitnessTacker" target="_blank" rel="noreferrer" className="font-medium text-brand-600 hover:underline dark:text-brand-400">
            View source on GitHub
          </a>
        </div>
      </footer>
    </div>
  );
};

export default Home;
