import { lazy, Suspense } from "react";
import type { ReactElement } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";

import Layout from "./pages/Layout";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Loading from "./components/Loading";
import { useAppContext } from "./context/AppContext";

// Everything except the landing/login pages is loaded on demand, so first paint is fast
// and the charting library is only downloaded once someone actually opens a chart.
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const FoodLog = lazy(() => import("./pages/FoodLog"));
const ActivityLog = lazy(() => import("./pages/ActivityLog"));
const Profile = lazy(() => import("./pages/Profile"));
const Reports = lazy(() => import("./pages/Reports"));
const ActivityChart = lazy(() => import("./pages/ActivityChart"));
const BodyChart = lazy(() => import("./pages/BodyChart"));
const GoalChart = lazy(() => import("./pages/GoalChart"));
const ConsistencyChart = lazy(() => import("./pages/ConsistencyChart"));

const AdminLayout = lazy(() => import("./admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./admin/AdminDashboard"));
const UserManagement = lazy(() => import("./admin/UserManagement"));
const GlobalFoodLogs = lazy(() => import("./admin/GlobalFoodLogs"));
const GlobalActivityLogs = lazy(() => import("./admin/GlobalActivityLogs"));

const App = () => {
  const { user, isUserFetched, onboardingCompleted } = useAppContext();

  if (!isUserFetched) return <Loading />;

  // Where a logged-in person belongs.
  const home = user?.isAdmin ? "/admin" : onboardingCompleted ? "/app" : "/onboarding";

  const memberOnly = (page: ReactElement) => {
    if (!user) return <Navigate to="/login" replace />;
    if (user.isAdmin) return <Navigate to="/admin" replace />;
    if (!onboardingCompleted) return <Navigate to="/onboarding" replace />;
    return page;
  };

  const adminOnly = (page: ReactElement) => {
    if (!user) return <Navigate to="/login" replace />;
    if (!user.isAdmin) return <Navigate to="/app" replace />;
    return page;
  };

  return (
    <>
      {/* The ONLY Toaster in the app (a second one would show every notification twice). */}
      <Toaster position="top-center" />
      <Suspense fallback={<Loading />}>
        <Routes>
          {/* PUBLIC */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={user ? <Navigate to={home} replace /> : <Login />} />

          {/* ONBOARDING */}
          <Route
            path="/onboarding"
            element={
              !user ? <Navigate to="/login" replace /> :
              user.isAdmin ? <Navigate to="/admin" replace /> :
              onboardingCompleted ? <Navigate to="/app" replace /> : <Onboarding />
            }
          />

          {/* MEMBER APP */}
          <Route path="/app" element={memberOnly(<Layout />)}>
            <Route index element={<Dashboard />} />
            <Route path="food" element={<FoodLog />} />
            <Route path="activity" element={<ActivityLog />} />
            <Route path="profile" element={<Profile />} />
            <Route path="reports" element={<Reports />} />
            <Route path="reports/activity-chart" element={<ActivityChart />} />
            <Route path="reports/body-chart" element={<BodyChart />} />
            <Route path="reports/goal-chart" element={<GoalChart />} />
            <Route path="reports/consistency-chart" element={<ConsistencyChart />} />
          </Route>

          {/* ADMIN PANEL (the server enforces this too; this just keeps the UI shell away from non-admins) */}
          <Route path="/admin" element={adminOnly(<AdminLayout />)}>
            <Route index element={<AdminDashboard />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="logs" element={<GlobalFoodLogs />} />
            <Route path="activity-logs" element={<GlobalActivityLogs />} />
          </Route>

          {/* CATCH-ALL */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
};

export default App;
