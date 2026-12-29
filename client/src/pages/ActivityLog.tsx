import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ActivityIcon, DumbbellIcon, PlusIcon, TimerIcon, Trash2Icon } from "lucide-react";
import toast from "react-hot-toast";
import { useAppContext } from "../context/AppContext";
import type { ActivityEntry } from "../types";
import Card from "../components/ui/Card";
import Input from "../components/ui/Input";
import Button from "../components/ui/Button";
import { quickActivities } from "../assets/assets";
import api, { errorMessage } from "../configs/api";
import { entryDate, localDateStr } from "../utils/date";

interface ActivityForm {
  name: string;
  duration: number;
  calories: number;
}
const EMPTY_FORM: ActivityForm = { name: "", duration: 0, calories: 0 };

const ActivityLog = () => {
  const { allActivityLogs, setAllActivityLogs } = useAppContext();
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<ActivityForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const today = localDateStr();
  const activities = useMemo(() => allActivityLogs.filter((a) => entryDate(a) === today), [allActivityLogs, today]);
  const totalMinutes = activities.reduce((sum, a) => sum + a.duration, 0);

  const closeForm = () => {
    setShowForm(false);
    setFormData(EMPTY_FORM);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!formData.name.trim() || formData.duration < 1 || formData.calories < 1) {
      return toast.error("Please fill in the name, duration and calories");
    }
    setSaving(true);
    try {
      const { data } = await api.post<{ log: ActivityEntry }>("/activity-logs", {
        name: formData.name.trim(),
        duration: formData.duration,
        caloriesBurned: formData.calories,
        date: today,
      });
      setAllActivityLogs((prev) => [data.log, ...prev]);
      closeForm();
      toast.success("Activity added!");
    } catch (err) {
      toast.error(errorMessage(err, "Failed to save activity"));
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAdd = (activity: { name: string; rate: number }) => {
    setFormData({ name: activity.name, duration: 30, calories: 30 * activity.rate });
    setShowForm(true);
  };

  // For known activities, changing the duration re-estimates the calories.
  const handleDurationChange = (val: string | number) => {
    const duration = Number(val);
    const activity = quickActivities.find((a) => a.name === formData.name);
    setFormData({ ...formData, duration, calories: activity ? duration * activity.rate : formData.calories });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this activity?")) return;
    try {
      await api.delete(`/activity-logs/${id}`);
      setAllActivityLogs((prev) => prev.filter((a) => a._id !== id));
      toast.success("Activity deleted");
    } catch (err) {
      toast.error(errorMessage(err, "Delete failed"));
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white">Activity Log</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Track your workouts</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-slate-500 dark:text-slate-400">Active today</p>
            <p className="text-xl font-bold text-sky-600 dark:text-sky-400">{totalMinutes} min</p>
          </div>
        </div>
      </div>

      <div className="page-content-grid">
        {!showForm && (
          <div className="space-y-4">
            <Card>
              <h3 className="font-semibold text-slate-700 dark:text-slate-200 mb-3">Quick add</h3>
              <div className="flex flex-wrap gap-2">
                {quickActivities.map((activity) => (
                  <button
                    onClick={() => handleQuickAdd(activity)}
                    key={activity.name}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {activity.emoji} {activity.name}
                  </button>
                ))}
              </div>
            </Card>
            <Button className="w-full" onClick={() => setShowForm(true)}>
              <PlusIcon className="size-5" aria-hidden="true" />
              Add custom activity
            </Button>
          </div>
        )}

        {showForm && (
          <Card className="border-2 border-sky-200 dark:border-sky-800">
            <h3 className="font-semibold text-slate-800 dark:text-white mb-4">New activity</h3>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <Input label="Activity name" placeholder="e.g. Morning run" required maxLength={100} value={formData.name} onChange={(v) => setFormData({ ...formData, name: v.toString() })} />
              <div className="flex gap-4">
                <Input label="Duration (min)" type="number" className="flex-1" placeholder="30" min={1} max={600} required value={formData.duration || ""} onChange={handleDurationChange} />
                <Input label="Calories burned" type="number" className="flex-1" placeholder="200" min={1} max={5000} required value={formData.calories || ""} onChange={(v) => setFormData({ ...formData, calories: Number(v) })} />
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" variant="secondary" className="flex-1" onClick={closeForm}>Cancel</Button>
                <Button type="submit" className="flex-1" disabled={saving}>{saving ? "Saving..." : "Add activity"}</Button>
              </div>
            </form>
          </Card>
        )}

        {activities.length === 0 ? (
          <Card className="text-center py-12">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4">
              <DumbbellIcon className="w-8 h-8 text-slate-400 dark:text-slate-500" aria-hidden="true" />
            </div>
            <h3 className="font-semibold text-slate-700 dark:text-slate-200 mb-2">No activities logged today</h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm">Start moving and track your progress</p>
          </Card>
        ) : (
          <Card>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-500/15 flex items-center justify-center">
                <ActivityIcon className="size-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800 dark:text-white">Today's activities</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">{activities.length} logged</p>
              </div>
            </div>

            <div className="space-y-2">
              {activities.map((activity) => (
                <div key={activity._id} className="activity-entry-item">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-900/20 flex items-center justify-center">
                      <TimerIcon className="size-5 text-sky-500 dark:text-sky-400" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-700 dark:text-slate-200">{activity.name}</p>
                      <p className="text-sm text-slate-400">
                        {activity.createdAt ? new Date(activity.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "Recently"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-semibold text-slate-700 dark:text-slate-200">{activity.duration} min</p>
                      <p className="text-xs text-slate-400">{activity.caloriesBurned} kcal</p>
                    </div>
                    <button
                      onClick={() => handleDelete(activity._id)}
                      aria-label={`Delete ${activity.name}`}
                      className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                    >
                      <Trash2Icon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <span className="text-slate-500 dark:text-slate-400">Total active time</span>
              <span className="text-lg font-bold text-sky-600 dark:text-sky-400">{totalMinutes} minutes</span>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

export default ActivityLog;
