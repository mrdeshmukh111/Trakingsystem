import { Link, Outlet, useLocation } from "react-router-dom";
import { ShieldCheck, LayoutDashboard, Users } from "lucide-react";

export default function App() {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith("/admin");

  return (
    <div className="min-h-full flex flex-col">
      <header className="bg-brand-dark text-white shadow">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-semibold text-lg">
            <ShieldCheck size={22} />
            <span>IT Tool Installation Tracker</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <Link
              to="/"
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition ${
                !isAdmin ? "bg-white/20" : "hover:bg-white/10"
              }`}
            >
              <Users size={16} /> Employee
            </Link>
            <Link
              to="/admin"
              className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition ${
                isAdmin ? "bg-white/20" : "hover:bg-white/10"
              }`}
            >
              <LayoutDashboard size={16} /> Admin
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        <Outlet />
      </main>

      <footer className="text-center text-xs text-slate-500 py-4">
        Employee Daily Tool Installation Tracker · IT Department
      </footer>
    </div>
  );
}
