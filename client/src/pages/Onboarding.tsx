import { useId, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { CalendarDays, CheckCircle2, ChevronDown, PersonStanding, Ruler, ScaleIcon, Target } from "lucide-react";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import api, { errorMessage } from "../configs/api";
import { useAppContext } from "../context/AppContext";
import type { Goal } from "../types";
import { localDateStr } from "../utils/date";
import { bmiCategoryOf, bmiOf, formatBmi, planFor, recommendedGoalFor, suggestCalorieTarget } from "../utils/health";
import type { Gender } from "../utils/health";

type NumberField = number | "";

const GOALS: { value: Goal; label: string }[] = [
  { value: "lose", label: "Lose weight" },
  { value: "maintain", label: "Maintain" },
  { value: "gain", label: "Gain weight" },
];

const Onboarding = () => {
  const navigate = useNavigate();
  const { refreshAppData } = useAppContext();
  const genderId = useId();
  const [loading, setLoading] = useState(false);
  const [gender, setGender] = useState<Gender>("male");
  const [numbers, setNumbers] = useState<{ age: NumberField; weight: NumberField; height: NumberField }>({ age: "", weight: "", height: "" });
  const [chosenGoal, setChosenGoal] = useState<Goal | null>(null);

  const setNumber = (field: keyof typeof numbers, value: string | number) => {
    const text = value.toString();
    if (text === "") return setNumbers((p) => ({ ...p, [field]: "" }));
    const n = Number(text);
    if (!Number.isNaN(n)) setNumbers((p) => ({ ...p, [field]: n }));
  };

  const { age, weight, height } = numbers;
  const ready = age !== "" && weight !== "" && height !== "";

  const bmi = ready ? bmiOf(weight, height) : null;
  const category = bmi != null ? bmiCategoryOf(bmi) : null;
  const goal: Goal | null = chosenGoal ?? (bmi != null ? recommendedGoalFor(bmi) : null);
  // Losing weight when already underweight isn't safe advice, so that option is switched off.
  const loseBlocked = category === "underweight";
  const effectiveGoal: Goal | null = goal === "lose" && loseBlocked ? "gain" : goal;

  const calorieTarget = useMemo(
    () => (ready && effectiveGoal ? suggestCalorieTarget({ weight, height, age, gender }, effectiveGoal) : null),
    [ready, effectiveGoal, weight, height, age, gender]
  );

  // Real maths: how far from the healthy BMI range, at a gentle 0.5 kg (lose) / 0.25 kg (gain) per week.
  const plan = useMemo(() => (ready && effectiveGoal ? planFor(effectiveGoal, weight, height) : null), [ready, effectiveGoal, weight, height]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!ready || !effectiveGoal || !calorieTarget) return toast.error("Please fill in your age, weight and height");
    if (age < 5 || age > 120) return toast.error("Please enter an age between 5 and 120");
    if (weight < 20 || weight > 400) return toast.error("Please enter a weight between 20 and 400 kg");
    if (height < 80 || height > 260) return toast.error("Please enter a height between 80 and 260 cm");

    setLoading(true);
    try {
      await api.post("/profile", {
        age,
        weight,
        height,
        gender,
        goal: effectiveGoal,
        dailyCalorieIntake: calorieTarget,
        dailyCalorieBurn: 400,
        targetSteps: 10000,
        date: localDateStr(), // so today's weight lands on the right calendar day
      });
      await refreshAppData();
      toast.success("Profile saved. Welcome aboard!");
      navigate("/app", { replace: true });
    } catch (err) {
      toast.error(errorMessage(err, "Failed to save profile"));
    } finally {
      setLoading(false);
    }
  };

  const fieldClass = "pl-10 h-12 bg-slate-800/40 border-slate-700 focus:bg-slate-800";

  return (
    // The `dark` class makes the shared inputs use their dark styling on this intentionally dark page.
    <div className="dark min-h-screen w-full bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-brand-500/15 blur-[120px] rounded-full" />
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-sky-500/10 blur-[120px] rounded-full" />

      <form onSubmit={handleSubmit} className="relative z-10 w-full max-w-2xl bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="p-8 border-b border-slate-800 bg-slate-900/30">
          <div className="flex items-center gap-3 mb-2">
            <Target className="text-brand-400 size-7" aria-hidden="true" />
            <h1 className="text-2xl font-bold text-white tracking-tight">Set your baseline</h1>
          </div>
          <p className="text-slate-400">We use this to calculate your personal calorie target.</p>
        </div>

        <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
          <div className="relative">
            <CalendarDays className="absolute left-3 top-[41px] text-slate-500 size-5 z-10" aria-hidden="true" />
            <Input label="Age" type="number" placeholder="22" min={5} max={120} className={fieldClass} value={age} onChange={(v) => setNumber("age", v)} required />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor={genderId} className="text-sm font-medium text-slate-300 ml-1">Sex (used for the calorie formula)</label>
            <div className="relative">
              <PersonStanding className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 size-5 z-10" aria-hidden="true" />
              <select
                id={genderId}
                className="w-full bg-slate-800/40 border border-slate-700 text-white pl-10 pr-10 h-12 rounded-xl focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500 outline-none appearance-none transition-all cursor-pointer"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other / prefer not to say</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 size-4 pointer-events-none" aria-hidden="true" />
            </div>
          </div>

          <div className="relative">
            <ScaleIcon className="absolute left-3 top-[41px] text-slate-500 size-5 z-10" aria-hidden="true" />
            <Input label="Current weight (kg)" type="number" step="0.1" placeholder="70" min={20} max={400} className={fieldClass} value={weight} onChange={(v) => setNumber("weight", v)} required />
          </div>

          <div className="relative">
            <Ruler className="absolute left-3 top-[41px] text-slate-500 size-5 z-10" aria-hidden="true" />
            <Input label="Height (cm)" type="number" placeholder="175" min={80} max={260} className={fieldClass} value={height} onChange={(v) => setNumber("height", v)} required />
          </div>
        </div>

        {/* Goal choice: we suggest one from your BMI, but it's your decision. */}
        <fieldset className="mx-8 mb-6">
          <legend className="text-sm font-medium text-slate-300 mb-2 ml-1">
            Your goal {bmi != null && <span className="text-slate-500">(suggested: {recommendedGoalFor(bmi)})</span>}
          </legend>
          <div className="grid grid-cols-3 gap-3">
            {GOALS.map((g) => {
              const disabled = g.value === "lose" && loseBlocked;
              const selected = effectiveGoal === g.value;
              return (
                <button
                  key={g.value}
                  type="button"
                  disabled={disabled}
                  aria-pressed={selected}
                  onClick={() => setChosenGoal(g.value)}
                  className={`rounded-xl border px-3 py-3 text-sm font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                    selected ? "border-brand-400 bg-brand-500/20 text-white" : "border-slate-700 bg-slate-800/40 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
          {loseBlocked && <p className="mt-2 text-xs text-sky-300">Your BMI is below the healthy range, so weight loss isn't offered.</p>}
        </fieldset>

        <div className="mx-8 mb-6 p-6 bg-slate-950/50 border border-slate-800 rounded-xl grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500 tracking-widest mb-1">Body mass index</p>
            <p className="text-3xl font-black text-brand-300">{bmi != null ? formatBmi(bmi) : "--"}</p>
            {category && <p className="text-xs text-slate-400 capitalize mt-1">{category === "normal" ? "healthy range" : category}</p>}
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-500 tracking-widest mb-1">Daily calorie target</p>
            <p className="text-3xl font-black text-sky-300">{calorieTarget ?? "--"}{calorieTarget && <span className="text-sm font-semibold text-slate-400"> kcal</span>}</p>
          </div>
        </div>

        {effectiveGoal && ready && (
          <div className="mx-8 mb-8 p-5 bg-brand-500/10 border border-brand-500/25 rounded-xl flex items-start gap-4">
            <div className="bg-brand-500/15 p-3 rounded-lg shrink-0">
              <CheckCircle2 className="text-brand-300 size-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase text-brand-300 tracking-widest">Your plan</p>
              {plan ? (
                <p className="text-sm text-slate-200 leading-snug mt-1">
                  A healthy weight for your height is around <strong>{plan.targetWeight} kg</strong>, which is {plan.diffKg} kg {effectiveGoal === "lose" ? "below" : "above"} your current weight.
                  At a gentle {plan.pace} kg per week that takes roughly <strong>{plan.weeks} weeks</strong>.
                </p>
              ) : (
                <p className="text-sm text-slate-200 leading-snug mt-1">
                  {effectiveGoal === "maintain" ? "Keep your current weight steady with the daily target above." : "You're already at or past the healthy-range weight for this goal; the target above keeps you moving in the right direction."}
                </p>
              )}
              <p className="text-[11px] text-slate-500 mt-2">Estimates only (Mifflin-St Jeor formula). Not medical advice. You can change your targets in your profile later.</p>
            </div>
          </div>
        )}

        <div className="p-8 pt-0">
          <Button type="submit" disabled={loading || !ready} className="w-full py-4 text-lg font-bold rounded-xl shadow-lg shadow-brand-900/30">
            {loading ? "Saving..." : "Finish and start tracking"}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default Onboarding;
