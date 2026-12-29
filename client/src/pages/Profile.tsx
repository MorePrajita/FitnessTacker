import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, Clock, LogOutIcon, Ruler, Scale, Calendar, Target, Trash2Icon, TrendingUp, UserCircle, Flame } from "lucide-react";
import { useAppContext } from "../context/AppContext";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Select from "../components/ui/Select";
import { goalLabels, goalOptions } from "../assets/assets";
import api, { errorMessage } from "../configs/api";
import type { Goal } from "../types";
import { localDateStr } from "../utils/date";
import { bmiCategoryOf, bmiOf, formatBmi, planFor, suggestCalorieTarget } from "../utils/health";
import type { Gender } from "../utils/health";
import type { ReactNode } from "react";

interface FormState {
  age: number;
  weight: number;
  height: number;
  gender: Gender;
  goal: Goal;
  dailyCalorieIntake: number;
  dailyCalorieBurn: number;
}

const genderOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other / prefer not to say" },
];

const Profile = () => {
  const { user, profile, logout, refreshAppData } = useAppContext();
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [totals, setTotals] = useState<{ meals: number; workouts: number; memberSince: string | null } | null>(null);
  const [form, setForm] = useState<FormState>({ age: 0, weight: 0, height: 0, gender: "other", goal: "maintain", dailyCalorieIntake: 2000, dailyCalorieBurn: 400 });
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Keep the form in sync with the saved profile.
  useEffect(() => {
    if (!profile) return;
    setForm({
      age: profile.age ?? 0,
      weight: profile.weight ?? 0,
      height: profile.height ?? 0,
      gender: profile.gender ?? "other",
      goal: profile.goal ?? "maintain",
      dailyCalorieIntake: profile.dailyCalorieIntake ?? 2000,
      dailyCalorieBurn: profile.dailyCalorieBurn ?? 400,
    });
  }, [profile]);

  // All-time totals come from the server (the app only keeps the last week of logs in memory).
  useEffect(() => {
    let cancelled = false;
    api
      .get<{ meals: number; workouts: number; memberSince: string | null }>("/profile/stats")
      .then((res) => !cancelled && setTotals(res.data))
      .catch(() => !cancelled && setTotals(null));
    return () => {
      cancelled = true;
    };
  }, [profile]);

  const plan = useMemo(() => (profile?.weight && profile?.height ? planFor(profile.goal, profile.weight, profile.height) : null), [profile]);
  const formReady = form.age > 0 && form.weight > 0 && form.height > 0;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (form.age < 5 || form.age > 120) return toast.error("Age must be between 5 and 120");
    if (form.weight < 20 || form.weight > 400) return toast.error("Weight must be between 20 and 400 kg");
    if (form.height < 80 || form.height > 260) return toast.error("Height must be between 80 and 260 cm");
    if (form.dailyCalorieIntake < 800 || form.dailyCalorieIntake > 6000) return toast.error("Calorie target must be between 800 and 6000");

    setSaving(true);
    try {
      await api.put("/profile", { ...form, date: localDateStr() });
      await refreshAppData();
      toast.success("Profile updated");
      setIsEditing(false);
    } catch (err) {
      toast.error(errorMessage(err, "Failed to update profile"));
    } finally {
      setSaving(false);
    }
  };

  const suggestTarget = () => {
    if (!formReady) return toast.error("Fill in your age, weight and height first");
    const target = suggestCalorieTarget({ weight: form.weight, height: form.height, age: form.age, gender: form.gender }, form.goal);
    setForm((f) => ({ ...f, dailyCalorieIntake: target }));
    toast.success(`Suggested target for your details: ${target} kcal`);
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!deletePassword || deleting) return;
    setDeleting(true);
    try {
      await api.delete("/auth/me", { data: { password: deletePassword } });
      toast.success("Your account and data were deleted");
      logout();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't delete your account"));
    } finally {
      setDeleting(false);
    }
  };

  if (!user) return null;

  const bmi = profile?.bmi ?? (profile?.weight && profile?.height ? bmiOf(profile.weight, profile.height) : null);
  const bmiCategory = profile?.bmiCategory ?? (bmi != null ? bmiCategoryOf(bmi) : null);

  return (
    <div className="page-container max-w-6xl mx-auto p-6">
      <div className="mb-8 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-white">Profile</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">{user.name} &middot; {user.email}</p>
        </div>
        <UserCircle size={44} className="hidden md:block text-brand-500 opacity-80" aria-hidden="true" />
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-400 ml-1">Your details</h2>

          {isEditing ? (
            <Card className="border-2 border-brand-500/40 p-6">
              <form className="space-y-4" onSubmit={handleSave}>
                <Input label="Age" type="number" min={5} max={120} value={form.age || ""} onChange={(v) => setForm({ ...form, age: Number(v) })} required />
                <Input label="Weight (kg)" type="number" step="0.1" min={20} max={400} value={form.weight || ""} onChange={(v) => setForm({ ...form, weight: Number(v) })} required />
                <Input label="Height (cm)" type="number" min={80} max={260} value={form.height || ""} onChange={(v) => setForm({ ...form, height: Number(v) })} required />
                <Select label="Sex (used for the calorie formula)" value={form.gender} onChange={(v) => setForm({ ...form, gender: v as Gender })} options={genderOptions} />
                <Select label="Goal" value={form.goal} onChange={(v) => setForm({ ...form, goal: v as Goal })} options={goalOptions} />
                <Input label="Daily calorie target (kcal)" type="number" min={800} max={6000} value={form.dailyCalorieIntake || ""} onChange={(v) => setForm({ ...form, dailyCalorieIntake: Number(v) })} required />
                <button type="button" onClick={suggestTarget} className="text-sm font-semibold text-brand-600 hover:underline dark:text-brand-400">
                  Suggest a target for my details
                </button>
                <Input label="Daily burn goal (kcal)" type="number" min={0} max={3000} value={form.dailyCalorieBurn} onChange={(v) => setForm({ ...form, dailyCalorieBurn: Number(v) })} />
                <div className="flex gap-3 pt-2">
                  <Button type="button" variant="secondary" onClick={() => setIsEditing(false)} className="flex-1">Cancel</Button>
                  <Button type="submit" className="flex-1" disabled={saving}>{saving ? "Saving..." : "Save changes"}</Button>
                </div>
              </form>
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              <MetricRow label="Age" value={profile?.age ? `${profile.age} years` : "--"} icon={<Calendar className="text-sky-500" />} />
              <MetricRow label="Weight" value={profile?.weight ? `${profile.weight} kg` : "--"} icon={<Scale className="text-brand-500" />} />
              <MetricRow label="Height" value={profile?.height ? `${profile.height} cm` : "--"} icon={<Ruler className="text-brand-500" />} />
              <MetricRow label="BMI" value={bmi != null ? `${formatBmi(bmi)}${bmiCategory ? ` (${bmiCategory})` : ""}` : "--"} icon={<TrendingUp className="text-sky-500" />} />
              <MetricRow label="Goal" value={profile ? goalLabels[profile.goal] : "--"} icon={<Target className="text-amber-500" />} />
              <MetricRow label="Calorie target" value={profile ? `${profile.dailyCalorieIntake} kcal` : "--"} icon={<Flame className="text-brand-500" />} />
              <Button onClick={() => setIsEditing(true)} className="mt-2 py-4">Edit profile details</Button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-sky-600 dark:text-sky-400 ml-1 mb-4">Journey</h2>
          <Card className="p-6 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-brand-50 dark:bg-brand-500/10 border border-brand-100 dark:border-brand-500/25 p-6 rounded-2xl text-center">
                <p className="text-4xl font-black text-brand-600 dark:text-brand-300">{totals?.meals ?? "--"}</p>
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mt-2">Meals logged</p>
              </div>
              <div className="bg-sky-50 dark:bg-sky-500/10 border border-sky-100 dark:border-sky-500/25 p-6 rounded-2xl text-center">
                <p className="text-4xl font-black text-sky-600 dark:text-sky-300">{totals?.workouts ?? "--"}</p>
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mt-2">Workouts</p>
              </div>
            </div>

            <div className="space-y-3">
              <StatusRow label="Member since" value={totals?.memberSince ? new Date(totals.memberSince).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "--"} icon={<Clock className="text-slate-400" />} />
              <StatusRow
                label="Weekly objective"
                value={profile?.goal === "lose" ? "Lose about 0.5 kg per week" : profile?.goal === "gain" ? "Gain about 0.25 kg per week" : "Keep your weight steady"}
                icon={<TrendingUp className="text-amber-500" />}
              />
              <StatusRow
                label="Estimated time to a healthy weight"
                value={plan ? `About ${plan.weeks} weeks (to ~${plan.targetWeight} kg)` : profile ? "No weight change needed for this goal" : "--"}
                icon={<CheckCircle2 className="text-brand-500" />}
              />
            </div>

            <Button variant="danger" onClick={logout} className="w-full py-4">
              <LogOutIcon size={20} aria-hidden="true" /> Log out
            </Button>
          </Card>

          {!user.isAdmin && (
            <Card className="mt-6 p-6 border-red-200 dark:border-red-900/50">
              <h3 className="font-bold text-red-700 dark:text-red-400 flex items-center gap-2">
                <Trash2Icon className="size-4" aria-hidden="true" /> Delete my account
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Permanently removes your account and all your meals, workouts and weight history. This can't be undone.</p>
              {!confirmingDelete ? (
                <Button variant="danger" className="mt-4" onClick={() => setConfirmingDelete(true)}>Delete account...</Button>
              ) : (
                <form onSubmit={handleDeleteAccount} className="mt-4 space-y-3">
                  <Input label="Enter your password to confirm" type="password" autoComplete="current-password" value={deletePassword} onChange={(v) => setDeletePassword(v.toString())} required />
                  <div className="flex gap-3">
                    <Button type="button" variant="secondary" className="flex-1" onClick={() => { setConfirmingDelete(false); setDeletePassword(""); }}>Keep my account</Button>
                    <Button type="submit" variant="danger" className="flex-1" disabled={deleting || !deletePassword}>{deleting ? "Deleting..." : "Delete forever"}</Button>
                  </div>
                </form>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

const MetricRow = ({ label, value, icon }: { label: string; value: string; icon: ReactNode }) => (
  <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
    <div className="flex items-center gap-4">
      <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl" aria-hidden="true">{icon}</div>
      <span className="font-semibold text-slate-500 dark:text-slate-400">{label}</span>
    </div>
    <span className="text-lg font-bold text-slate-800 dark:text-white">{value}</span>
  </div>
);

const StatusRow = ({ label, value, icon }: { label: string; value: string; icon: ReactNode }) => (
  <div className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 rounded-2xl">
    <div className="size-11 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center border border-slate-200 dark:border-slate-700 shrink-0" aria-hidden="true">{icon}</div>
    <div>
      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="font-semibold text-slate-700 dark:text-slate-200">{value}</p>
    </div>
  </div>
);

export default Profile;
