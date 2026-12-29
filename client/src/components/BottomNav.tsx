import { Activity, BarChart3, Home, User, Utensils } from "lucide-react";
import { NavLink } from "react-router-dom";

const navItems = [
  { path: "/app", label: "Home", icon: Home, end: true },
  { path: "/app/food", label: "Food", icon: Utensils, end: false },
  { path: "/app/activity", label: "Activity", icon: Activity, end: false },
  { path: "/app/reports", label: "Reports", icon: BarChart3, end: false },
  { path: "/app/profile", label: "Profile", icon: User, end: false },
];

/** Phone/tablet navigation. The desktop sidebar is hidden below the `lg` breakpoint, so without this there is no menu on mobile. */
const BottomNav = () => (
  <nav
    aria-label="Main"
    className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 lg:hidden"
    style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
  >
    <div className="max-w-lg mx-auto flex justify-around items-center h-16">
      {navItems.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.end}
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors ${
              isActive ? "text-brand-600 dark:text-brand-400" : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`
          }
        >
          <item.icon className="size-5" aria-hidden="true" />
          <span className="text-[11px] font-medium">{item.label}</span>
        </NavLink>
      ))}
    </div>
  </nav>
);

export default BottomNav;
