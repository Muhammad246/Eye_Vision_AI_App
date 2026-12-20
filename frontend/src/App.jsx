import { useEffect, useState, useSyncExternalStore } from "react";
import { getUser, subscribe, restore } from "./services/api";
import AuthPage from "./pages/AuthPage";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "./layouts/DashboardLayout";
import DashboardPage from "./pages/DashboardPage";
import SingleAnalysisPage from "./pages/SingleAnalysisPage";
import BatchAnalysisPage from "./pages/BatchAnalysisPage";
import HistoryPage from "./pages/HistoryPage";
import AnalysisDetailPage from "./pages/AnalysisDetailPage";

export default function App() {
  const user = useSyncExternalStore(subscribe, getUser);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    restore().catch(err => setError(err.message)).finally(() => setLoading(false));
  }, []);
  if (loading) return <main className="p-10 text-center">Checking session...</main>;
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage key="login" initialError={error} />} />
        <Route path="/register" element={user ? <Navigate to="/" replace /> : <AuthPage key="register" register />} />
        <Route element={user ? <DashboardLayout key={user.id} user={user} /> : <Navigate to="/login" replace />}>
          <Route index element={<DashboardPage />} />
          <Route path="/analyse" element={<SingleAnalysisPage />} />
          <Route path="/batch" element={<BatchAnalysisPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/analyses/:analysisId" element={<AnalysisDetailPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
