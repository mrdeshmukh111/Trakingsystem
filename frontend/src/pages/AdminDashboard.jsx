import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  getToken,
  clearToken,
  getStats,
  getAdminEmployees,
  addEmployee,
  updateEmployee,
  deleteEmployee,
  uploadEmployees,
  exportReport,
  resetCampaign,
} from "../api";
import {
  Users,
  CheckCircle2,
  Clock,
  Percent,
  Upload,
  Plus,
  Pencil,
  Trash2,
  Download,
  RefreshCw,
  LogOut,
  Filter,
  Loader2,
  X,
} from "lucide-react";

const TEAMS = ["Chennai", "Mumbai"];

function StatCard({ icon: Icon, label, value, tone = "slate" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-green-100 text-green-700",
    red: "bg-red-100 text-red-700",
    blue: "bg-blue-100 text-blue-700",
  };
  return (
    <div className="bg-white rounded-xl shadow p-4 flex items-center gap-3">
      <div className={`w-11 h-11 rounded-lg flex items-center justify-center ${tones[tone]}`}>
        <Icon size={22} />
      </div>
      <div>
        <div className="text-2xl font-bold text-slate-800 leading-none">{value}</div>
        <div className="text-xs text-slate-500 mt-1">{label}</div>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState({ team: "", date: "", status: "" });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const [modal, setModal] = useState(null); // 'add' | 'edit' | 'upload' | 'reset'
  const [editing, setEditing] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [s, r] = await Promise.all([getStats(), getAdminEmployees(filters)]);
      setStats(s);
      setRows(r);
    } catch (e) {
      setError(e.message);
      if (String(e.message).toLowerCase().includes("token")) {
        clearToken();
        navigate("/admin/login");
      }
    } finally {
      setLoading(false);
    }
  }, [filters, navigate]);

  useEffect(() => {
    if (!getToken()) {
      navigate("/admin/login");
      return;
    }
    loadAll();
  }, [loadAll, navigate]);

  function flash(text) {
    setMsg(text);
    setTimeout(() => setMsg(""), 3500);
  }

  function logout() {
    clearToken();
    navigate("/admin/login");
  }

  async function handleDelete(emp) {
    if (!confirm(`Delete ${emp.name}? This also removes their tracking history.`)) return;
    try {
      await deleteEmployee(emp.id);
      flash(`${emp.name} deleted.`);
      loadAll();
    } catch (e) {
      setError(e.message);
    }
  }

  if (!getToken()) return null;

  return (
    <div>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Admin Dashboard</h1>
          {stats?.campaign && (
            <p className="text-sm text-slate-500">
              Current campaign: <b>{stats.campaign.name}</b>
              {stats.campaign.tool_name ? ` · Tool: ${stats.campaign.tool_name}` : ""}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setModal("upload")} className="btn-primary">
            <Upload size={16} /> Upload list
          </button>
          <button onClick={() => { setEditing(null); setModal("add"); }} className="btn-outline">
            <Plus size={16} /> Add
          </button>
          <button onClick={() => setModal("reset")} className="btn-outline">
            <RefreshCw size={16} /> New campaign
          </button>
          <button onClick={logout} className="btn-ghost">
            <LogOut size={16} /> Logout
          </button>
        </div>
      </div>

      {msg && <div className="mt-3 bg-green-50 text-green-700 px-4 py-2 rounded-lg text-sm">{msg}</div>}
      {error && <div className="mt-3 bg-red-50 text-red-700 px-4 py-2 rounded-lg text-sm">{error}</div>}

      {/* Stat cards */}
      {stats && (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
            <StatCard icon={Users} label="Total employees" value={stats.overall.total} tone="blue" />
            <StatCard icon={CheckCircle2} label="Completed" value={stats.overall.completed} tone="green" />
            <StatCard icon={Clock} label="Pending" value={stats.overall.pending} tone="red" />
            <StatCard icon={Percent} label="Overall completion" value={`${stats.overall.percent}%`} tone="slate" />
          </div>

          <div className="grid md:grid-cols-2 gap-3 mt-3">
            {stats.perTeam.map((t) => (
              <div key={t.team} className="bg-white rounded-xl shadow p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-slate-800">{t.team} Team</h3>
                  <span className="text-sm text-slate-500">{t.percent}% done</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-green-500" style={{ width: `${t.percent}%` }} />
                </div>
                <div className="flex gap-4 mt-3 text-sm">
                  <span className="text-slate-600">Total: <b>{t.total}</b></span>
                  <span className="text-green-600">Completed: <b>{t.completed}</b></span>
                  <span className="text-red-600">Pending: <b>{t.pending}</b></span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Filters + export */}
      <div className="bg-white rounded-xl shadow p-4 mt-5 flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-1 text-slate-500 text-sm">
          <Filter size={16} /> Filters
        </div>
        <select
          value={filters.team}
          onChange={(e) => setFilters((f) => ({ ...f, team: e.target.value }))}
          className="input"
        >
          <option value="">All teams</option>
          {TEAMS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
          className="input"
        >
          <option value="">All status</option>
          <option value="completed">Completed</option>
          <option value="pending">Pending</option>
        </select>
        <input
          type="date"
          value={filters.date}
          onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
          className="input"
        />
        <button onClick={() => setFilters({ team: "", date: "", status: "" })} className="btn-ghost">
          Clear
        </button>
        <div className="ml-auto flex gap-2">
          <button onClick={() => exportReport("xlsx", filters).catch((e) => setError(e.message))} className="btn-outline">
            <Download size={16} /> Excel
          </button>
          <button onClick={() => exportReport("csv", filters).catch((e) => setError(e.message))} className="btn-outline">
            <Download size={16} /> CSV
          </button>
        </div>
      </div>

      {/* Employee table */}
      <div className="bg-white rounded-xl shadow mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Emp Code</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Completed At</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  <Loader2 className="animate-spin inline" /> Loading…
                </td></tr>
              )}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No employees.</td></tr>
              )}
              {!loading && rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{r.name}</td>
                  <td className="px-4 py-3 text-slate-500">{r.empCode || "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{r.team}</td>
                  <td className="px-4 py-3">
                    {r.completed ? (
                      <span className="inline-flex items-center gap-1 bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-medium">
                        <CheckCircle2 size={14} /> Completed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-xs font-medium">
                        <Clock size={14} /> Pending
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {r.completedAt ? new Date(r.completedAt + "Z").toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => { setEditing(r); setModal("edit"); }} className="icon-btn" title="Edit">
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => handleDelete(r)} className="icon-btn text-red-600" title="Delete">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      {(modal === "add" || modal === "edit") && (
        <EmployeeModal
          editing={modal === "edit" ? editing : null}
          onClose={() => setModal(null)}
          onSaved={(text) => { setModal(null); flash(text); loadAll(); }}
          onError={setError}
        />
      )}
      {modal === "upload" && (
        <UploadModal
          onClose={() => setModal(null)}
          onDone={(text) => { setModal(null); flash(text); loadAll(); }}
          onError={setError}
        />
      )}
      {modal === "reset" && (
        <ResetModal
          onClose={() => setModal(null)}
          onDone={(text) => { setModal(null); flash(text); loadAll(); }}
          onError={setError}
        />
      )}

      <StyleHelpers />
    </div>
  );
}

/* ----------------------------- Modals ----------------------------- */

function Shell({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <h3 className="font-semibold text-slate-800">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function EmployeeModal({ editing, onClose, onSaved, onError }) {
  const [name, setName] = useState(editing?.name || "");
  const [empCode, setEmpCode] = useState(editing?.empCode || "");
  const [team, setTeam] = useState(editing?.team || "Chennai");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      if (editing) {
        await updateEmployee(editing.id, { name, empCode });
        onSaved(`${name} updated.`);
      } else {
        await addEmployee({ team, name, empCode });
        onSaved(`${name} added to ${team}.`);
      }
    } catch (e) {
      onError(e.message);
      setBusy(false);
    }
  }

  return (
    <Shell title={editing ? "Edit employee" : "Add employee"} onClose={onClose}>
      <div className="space-y-3">
        {!editing && (
          <select value={team} onChange={(e) => setTeam(e.target.value)} className="input w-full">
            {TEAMS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="input w-full" />
        <input value={empCode} onChange={(e) => setEmpCode(e.target.value)} placeholder="Emp code (optional)" className="input w-full" />
        <button onClick={save} disabled={busy || !name.trim()} className="btn-primary w-full justify-center">
          {busy ? <Loader2 className="animate-spin" size={16} /> : null} Save
        </button>
      </div>
    </Shell>
  );
}

function UploadModal({ onClose, onDone, onError }) {
  const [team, setTeam] = useState("Chennai");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  async function go() {
    if (!file) return;
    setBusy(true);
    try {
      const res = await uploadEmployees(team, file);
      onDone(res.message || "Uploaded.");
    } catch (e) {
      onError(e.message);
      setBusy(false);
    }
  }

  return (
    <Shell title="Upload employee list" onClose={onClose}>
      <div className="space-y-3">
        <select value={team} onChange={(e) => setTeam(e.target.value)} className="input w-full">
          {TEAMS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="block w-full text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-brand file:text-white"
        />
        <p className="text-xs text-slate-400">
          CSV or Excel with a <b>Name</b> column (optional <b>Emp Code</b> column).
          Existing names are skipped, not duplicated.
        </p>
        <button onClick={go} disabled={busy || !file} className="btn-primary w-full justify-center">
          {busy ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />} Upload
        </button>
      </div>
    </Shell>
  );
}

function ResetModal({ onClose, onDone, onError }) {
  const [name, setName] = useState("");
  const [toolName, setToolName] = useState("");
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true);
    try {
      await resetCampaign({ name, toolName });
      onDone("New campaign started. Tracking reset; employee records kept.");
    } catch (e) {
      onError(e.message);
      setBusy(false);
    }
  }

  return (
    <Shell title="Start a new installation campaign" onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-slate-500">
          This resets completion tracking for a fresh installation drive.
          Employee lists are <b>kept</b>; old records stay as history.
        </p>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Campaign name (e.g. Antivirus v2)" className="input w-full" />
        <input value={toolName} onChange={(e) => setToolName(e.target.value)} placeholder="Tool name (optional)" className="input w-full" />
        <button onClick={go} disabled={busy} className="btn-primary w-full justify-center bg-amber-600 hover:bg-amber-700">
          {busy ? <Loader2 className="animate-spin" size={16} /> : <RefreshCw size={16} />} Start new campaign
        </button>
      </div>
    </Shell>
  );
}

/** Small utility classes injected once (keeps JSX readable). */
function StyleHelpers() {
  return (
    <style>{`
      .btn-primary{display:inline-flex;align-items:center;gap:.4rem;background:#1d4ed8;color:#fff;padding:.5rem .8rem;border-radius:.6rem;font-size:.875rem;font-weight:500}
      .btn-primary:hover{background:#1e3a8a}
      .btn-outline{display:inline-flex;align-items:center;gap:.4rem;border:1px solid #cbd5e1;color:#334155;padding:.5rem .8rem;border-radius:.6rem;font-size:.875rem}
      .btn-outline:hover{background:#f8fafc}
      .btn-ghost{display:inline-flex;align-items:center;gap:.4rem;color:#64748b;padding:.5rem .8rem;border-radius:.6rem;font-size:.875rem}
      .btn-ghost:hover{background:#f1f5f9}
      .icon-btn{display:inline-flex;padding:.35rem;border-radius:.5rem;color:#475569}
      .icon-btn:hover{background:#f1f5f9}
      .input{border:1px solid #cbd5e1;border-radius:.6rem;padding:.5rem .7rem;font-size:.875rem;outline:none}
      .input:focus{border-color:#1d4ed8;box-shadow:0 0 0 2px rgba(29,78,216,.15)}
    `}</style>
  );
}
