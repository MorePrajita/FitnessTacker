import { NavLink, Outlet } from "react-router-dom";
import { LogOutIcon } from "lucide-react";
import { useAppContext } from "../context/AppContext";

const links = [
  { to: "/admin", label: "Dashboard", end: true },
  { to: "/admin/users", label: "Users", end: false },
  { to: "/admin/logs", label: "Food Logs", end: false },
  { to: "/admin/activity-logs", label: "Activity Logs", end: false },
];

const AdminLayout = () => {
  const { user, logout } = useAppContext();

  return (
    <div className="min-h-screen bg-gray-100 flex">
      <aside className="w-64 bg-slate-900 text-white flex flex-col shrink-0">
        <div className="p-6 border-b border-slate-800">
          <p className="text-xl font-bold">Admin Panel</p>
          {user && <p className="mt-1 text-xs text-slate-400 truncate">{user.email}</p>}
        </div>
        <nav className="flex-1 p-4 space-y-2" aria-label="Admin navigation">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) => `block p-3 rounded transition-colors ${isActive ? "bg-brand-600 text-white" : "hover:bg-slate-800 text-slate-200"}`}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-slate-800">
          <button onClick={logout} className="flex w-full items-center gap-2 p-3 rounded text-slate-300 hover:bg-slate-800 hover:text-white transition-colors">
            <LogOutIcon className="size-4" aria-hidden="true" /> Log out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-10 overflow-x-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
