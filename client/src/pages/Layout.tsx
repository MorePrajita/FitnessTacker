import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import BottomNav from "../components/BottomNav";

export default function Layout() {
  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      <Sidebar />
      {/* extra bottom padding on small screens so content never hides behind the bottom nav */}
      <main className="flex-1 min-w-0 overflow-y-auto p-4 pb-24 sm:p-6 lg:p-8 lg:pb-8">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
