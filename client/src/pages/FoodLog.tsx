import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Loader2Icon, PlusIcon, SparklesIcon, Trash2Icon, UtensilsCrossedIcon } from "lucide-react";
import toast from "react-hot-toast";
import { useAppContext } from "../context/AppContext";
import type { FoodEntry, MealType } from "../types";
import Card from "../components/ui/Card";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Select from "../components/ui/Select";
import { mealIcons, mealTypeOptions, quickActivitiesFoodLog } from "../assets/assets";
import api, { errorMessage } from "../configs/api";
import { entryDate, localDateStr } from "../utils/date";
import { prepareImageForUpload } from "../utils/image";

// Rough calories for common foods, used to pre-fill the form as you type.
const foodCalories: Record<string, number> = {
  rice: 205, banana: 105, apple: 95, egg: 78, milk: 122, bread: 80, chicken: 165,
  paneer: 265, salad: 35, oatmeal: 150, yogurt: 100, roti: 120, dal: 180, potato: 163, pizza: 285,
  burger: 354, pasta: 221, curd: 59, idli: 58, dosa: 168, upma: 180, poha: 180, vada: 197, samosa: 262,
  paratha: 260, chapati: 120, naan: 262, biryani: 350, friedrice: 330, pulao: 290, khichdi: 210, sambar: 100,
  rasam: 35, chutney: 60, tea: 70, coffee: 80, black_coffee: 5, green_tea: 2, buttermilk: 40, lassi: 180, juice: 110,
  orange: 62, mango: 135, grapes: 104, watermelon: 46, papaya: 55, pineapple: 82, pomegranate: 105, coconut: 283, dates: 66,
  almonds: 164, cashews: 157, peanuts: 161, walnuts: 185, raisins: 85, chia_seeds: 58, flax_seeds: 55, peanut_butter: 188,
  cheese: 113, butter: 102, ghee: 112, soup: 90, sandwich: 250, fries: 312, noodles: 310, maggi: 340, chow_mein: 330, roll: 280,
  wrap: 240, sprouts: 70, boiled_egg: 78, omelette: 154, fish: 140, mutton: 294, tofu: 76, soya_chunks: 345,
};

const MEAL_ORDER: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

interface EntryForm {
  name: string;
  calories: number;
  mealType: MealType | "";
  fromAi: boolean;
}
const EMPTY_FORM: EntryForm = { name: "", calories: 0, mealType: "", fromAi: false };

const detectCalories = (foodName: string) => foodCalories[foodName.trim().toLowerCase().replace(/\s+/g, "_")] ?? 0;

function detectMealType(name: string): MealType {
  const hour = new Date().getHours();
  const lower = name.trim().toLowerCase();
  if (lower.includes("breakfast") || lower.includes("egg") || lower.includes("oatmeal")) return "breakfast";
  if (lower.includes("lunch") || lower.includes("rice") || lower.includes("dal")) return "lunch";
  if (lower.includes("snack") || lower.includes("banana") || lower.includes("apple")) return "snack";
  if (lower.includes("dinner") || lower.includes("chicken") || lower.includes("paneer")) return "dinner";
  if (hour >= 5 && hour < 12) return "breakfast";
  if (hour >= 12 && hour < 16) return "lunch";
  if (hour >= 16 && hour < 19) return "snack";
  return "dinner";
}

const FoodLog = () => {
  const { allFoodLogs, setAllFoodLogs } = useAppContext();
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<EntryForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [analysing, setAnalysing] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const today = localDateStr();
  const entries = useMemo(() => allFoodLogs.filter((e) => entryDate(e) === today), [allFoodLogs, today]);
  const totalCalories = entries.reduce((sum, e) => sum + e.calories, 0);

  const groupedEntries = useMemo(() => {
    const groups: Record<MealType, FoodEntry[]> = { breakfast: [], lunch: [], dinner: [], snack: [] };
    for (const e of entries) groups[e.mealType ?? "snack"].push(e);
    return groups;
  }, [entries]);

  // Only show the AI photo button if the server has an AI key configured.
  useEffect(() => {
    let cancelled = false;
    api
      .get<{ foodSnap: boolean }>("/ai/status")
      .then((res) => !cancelled && setAiEnabled(!!res.data.foodSnap))
      .catch(() => !cancelled && setAiEnabled(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const closeForm = () => {
    setShowForm(false);
    setFormData(EMPTY_FORM);
  };

  const handleFoodNameChange = (value: string | number) => {
    const name = value.toString();
    setFormData((prev) => ({
      ...prev,
      name,
      // Only auto-fill calories when we recognise the food, so we never wipe out what you typed.
      calories: detectCalories(name) || prev.calories,
      mealType: prev.mealType || detectMealType(name),
      fromAi: false,
    }));
  };

  const handleQuickAdd = (name: string) => {
    setFormData({ name: "", calories: 0, mealType: detectMealType(name), fromAi: false });
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const name = formData.name.trim();
    if (!name) return toast.error("Please enter a food name");
    if (!formData.calories || formData.calories < 1) return toast.error("Please enter the calories (at least 1)");
    if (!formData.mealType) return toast.error("Please choose a meal type");

    setSaving(true);
    try {
      const { data } = await api.post<{ log: FoodEntry }>("/food-log", {
        name,
        calories: formData.calories,
        mealType: formData.mealType,
        date: today,
        source: formData.fromAi ? "ai" : "manual",
      });
      setAllFoodLogs((prev) => [data.log, ...prev]); // instant UI update, no extra request
      closeForm();
      toast.success("Food logged!");
    } catch (err) {
      toast.error(errorMessage(err, "Failed to save entry"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this entry?")) return;
    try {
      await api.delete(`/food-log/${id}`);
      setAllFoodLogs((prev) => prev.filter((e) => e._id !== id));
      toast.success("Entry deleted");
    } catch (err) {
      toast.error(errorMessage(err, "Delete failed"));
    }
  };

  // AI Food Snap: photo -> estimate -> pre-fill the form so YOU confirm before anything is saved.
  const handleImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same photo again
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Please choose an image file");

    setAnalysing(true);
    try {
      const image = await prepareImageForUpload(file);
      const body = new FormData();
      body.append("image", image, "meal.jpg");
      const { data } = await api.post<{ result: { name: string; calories: number; confidence: string } }>("/ai/food-snap", body);
      const { name, calories, confidence } = data.result;
      setFormData({ name, calories, mealType: detectMealType(name), fromAi: true });
      setShowForm(true);
      toast.success(`Looks like ${name} (confidence: ${confidence}). Please check and save.`, { duration: 5000 });
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't analyse that photo. You can still log it manually."));
    } finally {
      setAnalysing(false);
    }
  };

  return (
    <div className="page-container p-4 max-w-6xl mx-auto">
      <div className="page-header mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Food Log</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Track your daily intake</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-slate-500 dark:text-slate-400">Today's total</p>
            <p className="text-xl font-bold text-brand-600 dark:text-brand-400">{totalCalories} kcal</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-4">
          {!showForm ? (
            <>
              <Card className="p-4">
                <h3 className="font-semibold text-slate-700 dark:text-slate-200 mb-3">Quick add</h3>
                <div className="flex flex-wrap gap-2">
                  {quickActivitiesFoodLog.map((a) => (
                    <button
                      key={a.name}
                      onClick={() => handleQuickAdd(a.name)}
                      className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 dark:hover:bg-brand-500/15 rounded-lg text-xs font-medium capitalize transition-colors"
                    >
                      {a.emoji} {a.name}
                    </button>
                  ))}
                </div>
              </Card>
              <Button className="w-full" onClick={() => setShowForm(true)}>
                <PlusIcon className="size-5" aria-hidden="true" /> Add food entry
              </Button>
              {aiEnabled && (
                <>
                  <Button variant="secondary" className="w-full" onClick={() => fileRef.current?.click()} disabled={analysing}>
                    <SparklesIcon className="size-5 text-brand-500" aria-hidden="true" /> AI food snap
                  </Button>
                  <p className="text-xs text-slate-400 -mt-2">Take or upload a photo of your meal and AI estimates the calories. You review it before it's saved.</p>
                  <input onChange={handleImageChange} type="file" accept="image/*" hidden ref={fileRef} />
                </>
              )}
            </>
          ) : (
            <Card className="p-4 border-2 border-brand-500/20">
              <h3 className="font-semibold mb-4 text-slate-800 dark:text-white">{formData.fromAi ? "Review AI estimate" : "New food entry"}</h3>
              {formData.fromAi && (
                <p role="note" className="mb-4 rounded-lg bg-brand-50 dark:bg-brand-500/10 p-3 text-xs text-brand-800 dark:text-brand-200">
                  Estimated by AI from your photo. Portion sizes are hard to judge, so please adjust the name or calories if needed.
                </p>
              )}
              <form className="space-y-4" onSubmit={handleSubmit}>
                <Input label="Food name" value={formData.name} onChange={handleFoodNameChange} placeholder="e.g. Poha" maxLength={100} required />
                <Input label="Calories (kcal)" type="number" min={1} max={5000} value={formData.calories || ""} onChange={(v) => setFormData({ ...formData, calories: Number(v) })} required />
                <Select label="Meal type" value={formData.mealType} onChange={(v) => setFormData({ ...formData, mealType: v as MealType })} options={mealTypeOptions} required />
                <div className="flex gap-2">
                  <Button className="flex-1" type="button" variant="secondary" onClick={closeForm}>Cancel</Button>
                  <Button type="submit" className="flex-1" disabled={saving}>{saving ? "Saving..." : "Add"}</Button>
                </div>
              </form>
            </Card>
          )}
        </div>

        <div className="md:col-span-2">
          {entries.length === 0 ? (
            <Card className="text-center py-16">
              <UtensilsCrossedIcon className="size-12 text-slate-300 mx-auto mb-4" aria-hidden="true" />
              <p className="text-slate-500">No food logged for today yet.</p>
            </Card>
          ) : (
            <div className="space-y-6">
              {MEAL_ORDER.map((type) => {
                const logs = groupedEntries[type];
                if (logs.length === 0) return null;
                const Icon = mealIcons[type];
                const subtotal = logs.reduce((s, e) => s + e.calories, 0);
                return (
                  <section key={type} className="space-y-2" aria-label={type}>
                    <div className="flex items-center justify-between px-2">
                      <div className="flex items-center gap-2">
                        <Icon className="size-5 text-brand-500" aria-hidden="true" />
                        <h3 className="font-bold capitalize text-slate-700 dark:text-slate-200">{type}</h3>
                      </div>
                      <span className="text-sm font-medium text-slate-500">{subtotal} kcal</span>
                    </div>
                    {logs.map((entry) => (
                      <Card key={entry._id} className="p-3 flex items-center justify-between">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {entry.name}
                          {entry.source === "ai" && (
                            <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">AI</span>
                          )}
                        </span>
                        <div className="flex items-center gap-4">
                          <span className="text-brand-600 dark:text-brand-400 font-semibold">{entry.calories} kcal</span>
                          <button onClick={() => handleDelete(entry._id)} aria-label={`Delete ${entry.name}`} className="text-slate-400 hover:text-red-500">
                            <Trash2Icon className="size-4" />
                          </button>
                        </div>
                      </Card>
                    ))}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {analysing && (
        <div role="status" aria-live="polite" className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-50">
          <Loader2Icon className="size-10 text-white animate-spin" aria-hidden="true" />
          <p className="text-white text-sm">Analysing your photo...</p>
        </div>
      )}
    </div>
  );
};

export default FoodLog;
