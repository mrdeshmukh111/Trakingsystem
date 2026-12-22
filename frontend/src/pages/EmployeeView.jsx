import { useEffect, useMemo, useState } from "react";
import {
  getTeams,
  getEmployees,
  submitStatus,
} from "../api";
import {
  Building2,
  Search,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Loader2,
  PartyPopper,
} from "lucide-react";

export default function EmployeeView() {
  const [teams, setTeams] = useState([]);
  const [team, setTeam] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getTeams().then(setTeams).catch((e) => setError(e.message));
  }, []);

  async function chooseTeam(t) {
    setTeam(t);
    setSelected(null);
    setConfirmation(null);
    setError("");
    setQuery("");
    setLoading(true);
    try {
      setEmployees(await getEmployees(t.name));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        (e.empCode || "").toLowerCase().includes(q)
    );
  }, [employees, query]);

  async function markCompleted() {
    if (!selected) return;
    setLoading(true);
    setError("");
    try {
      const res = await submitStatus(selected.id);
      setConfirmation({ name: selected.name, at: res.completedAt, message: res.message });
    } catch (e) {
      setError(e.message);
      // refresh list so an already-completed state shows correctly
      if (team) getEmployees(team.name).then(setEmployees).catch(() => {});
    } finally {
      setLoading(false);
    }
  }

  /* ---------- Confirmation screen ---------- */
  if (confirmation) {
    return (
      <div className="max-w-md mx-auto mt-10 bg-white rounded-2xl shadow p-8 text-center">
        <div className="mx-auto w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
          <PartyPopper className="text-green-600" size={32} />
        </div>
        <h2 className="mt-4 text-xl font-semibold text-slate-800">Thank you!</h2>
        <p className="mt-2 text-slate-600">{confirmation.message}</p>
        <p className="mt-1 text-xs text-slate-400">
          Recorded at {new Date(confirmation.at + "Z").toLocaleString()}
        </p>
        <button
          onClick={() => {
            setConfirmation(null);
            setSelected(null);
            setTeam(null);
          }}
          className="mt-6 w-full bg-brand text-white rounded-lg py-2.5 font-medium hover:bg-brand-dark transition"
        >
          Done
        </button>
      </div>
    );
  }

  /* ---------- Step 1: choose team ---------- */
  if (!team) {
    return (
      <div className="max-w-xl mx-auto mt-6">
        <h1 className="text-2xl font-bold text-center text-slate-800">
          Select your team
        </h1>
        <p className="text-center text-slate-500 mt-1">
          Pick your office location to find your name.
        </p>
        {error && <p className="text-red-600 text-center mt-3">{error}</p>}
        <div className="grid sm:grid-cols-2 gap-4 mt-6">
          {teams.map((t) => (
            <button
              key={t.id}
              onClick={() => chooseTeam(t)}
              className="bg-white rounded-2xl shadow p-6 text-left hover:shadow-lg hover:-translate-y-0.5 transition border border-transparent hover:border-brand"
            >
              <Building2 className="text-brand" size={28} />
              <div className="mt-3 text-lg font-semibold text-slate-800">
                {t.name} Team
              </div>
              <div className="text-sm text-slate-500">Tap to view employees</div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  /* ---------- Step 2: find & select name ---------- */
  return (
    <div className="max-w-2xl mx-auto">
      <button
        onClick={() => setTeam(null)}
        className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft size={16} /> Back to teams
      </button>

      <h1 className="text-xl font-bold text-slate-800 mt-3">
        {team.name} Team — find your name
      </h1>

      <div className="mt-3 relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search your name…"
          className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-brand focus:ring-2 focus:ring-brand/20 outline-none"
        />
      </div>

      {error && <p className="text-red-600 mt-3">{error}</p>}

      <div className="mt-4 bg-white rounded-2xl shadow divide-y max-h-[55vh] overflow-auto">
        {loading && (
          <div className="p-6 flex items-center justify-center text-slate-400">
            <Loader2 className="animate-spin" />
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="p-6 text-center text-slate-400">No matching names.</div>
        )}
        {!loading &&
          filtered.map((e) => {
            const isSel = selected?.id === e.id;
            return (
              <button
                key={e.id}
                disabled={e.completed}
                onClick={() => setSelected(e)}
                className={`w-full flex items-center justify-between px-4 py-3 text-left transition ${
                  e.completed
                    ? "bg-green-50 cursor-not-allowed"
                    : isSel
                    ? "bg-brand/10"
                    : "hover:bg-slate-50"
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`w-4 h-4 rounded-full border-2 ${
                      isSel ? "border-brand bg-brand" : "border-slate-300"
                    }`}
                  />
                  <span className="font-medium text-slate-800">{e.name}</span>
                  {e.empCode && (
                    <span className="text-xs text-slate-400">{e.empCode}</span>
                  )}
                </span>
                {e.completed ? (
                  <span className="flex items-center gap-1 text-green-600 text-sm">
                    <CheckCircle2 size={16} /> Completed
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-slate-400 text-sm">
                    <Clock size={16} /> Pending
                  </span>
                )}
              </button>
            );
          })}
      </div>

      <button
        disabled={!selected || loading}
        onClick={markCompleted}
        className="mt-5 w-full flex items-center justify-center gap-2 bg-green-600 text-white rounded-xl py-3.5 font-semibold text-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-green-700 transition"
      >
        <CheckCircle2 size={20} />
        {selected ? `Installation Completed — ${selected.name}` : "Select your name first"}
      </button>
    </div>
  );
}
