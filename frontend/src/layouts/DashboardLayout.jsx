import { useEffect, useState } from "react";
import { NavLink, Outlet, Link, useLocation } from "react-router-dom";
import {
  History,
  Layers,
  LayoutDashboard,
  Leaf,
  Menu,
  Plus,
  ScanLine,
  X,
} from "lucide-react";
import { signOut, fetchApiRoot } from "../services/api";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/analyse", label: "Single Analysis", icon: ScanLine },
  { to: "/batch", label: "Batch Analysis", icon: Layers },
  { to: "/history", label: "Analysis History", icon: History },
];

export default function DashboardLayout({ user }) {
  const [logoutError, setLogoutError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiStatus, setApiStatus] = useState("checking"); // "online" | "offline" | "checking"
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    const check = () => fetchApiRoot()
      .then(() => {
        if (active) setApiStatus("online");
      })
      .catch(() => {
        if (active) setApiStatus("offline");
      });
    check();
    window.addEventListener("online", check);
    return () => {
      active = false;
      window.removeEventListener("online", check);
    };
  }, []);

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[#0f291e] px-4 py-6 text-emerald-50">
      <div>
        <Link to="/" className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-white">
              Eye Vision
            </p>
            <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-300/80">
              Crop AI Diagnostics
            </p>
          </div>
        </Link>

        <nav className="mt-8 space-y-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-emerald-500/20 text-white shadow-xs ring-1 ring-emerald-400/30"
                    : "text-emerald-100/75 hover:bg-white/5 hover:text-white"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-3 px-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-800 text-sm font-bold">
            {user.full_name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.full_name}</p>
            <p className="truncate text-xs text-emerald-200">{user.email}</p>
            <button className="mt-1 text-xs underline" onClick={() => signOut().catch(() => setLogoutError("Logout failed. Please retry."))}>Log out</button>
          </div>
        </div>
        {logoutError && <p role="alert">{logoutError}</p>}
        <div className="rounded-xl border border-emerald-400/15 bg-emerald-950/60 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-emerald-200/80">API Engine</span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span
                className={`h-2 w-2 rounded-full ${
                  apiStatus === "online"
                    ? "bg-emerald-400"
                    : apiStatus === "offline"
                    ? "bg-rose-400"
                    : "bg-amber-300 animate-pulse"
                }`}
              />
              {apiStatus === "online"
                ? "Connected"
                : apiStatus === "offline"
                ? "Offline"
                : "Checking"}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-emerald-200/60">
            eye-vision v1.0.0
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f7f4] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-emerald-200 hover:bg-white/10"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-emerald-900/10 bg-white/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 lg:hidden">
                <Leaf className="h-5 w-5 text-emerald-700" />
                <span className="font-bold text-slate-900">Eye Vision</span>
              </div>
              <p className="hidden text-sm font-medium text-slate-500 lg:block">
                AI-Assisted Crop Pathology &amp; Disease Surveillance
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to="/batch"
                className="hidden items-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-emerald-50 sm:inline-flex"
              >
                <Layers className="h-3.5 w-3.5 text-emerald-700" />
                Batch Scan
              </Link>
              <Link
                to="/analyse"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
              >
                <Plus className="h-4 w-4" />
                New Analysis
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
