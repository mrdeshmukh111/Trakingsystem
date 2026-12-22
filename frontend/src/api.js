/** Tiny API helper around fetch. */
const BASE = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

const TOKEN_KEY = "ett_admin_token";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

async function request(path, { method = "GET", body, admin = false, raw = false } = {}) {
  const headers = {};
  if (body && !(body instanceof FormData)) headers["Content-Type"] = "application/json";
  if (admin) headers["Authorization"] = `Bearer ${getToken()}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });

  if (raw) return res;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || "Request failed");
  return data;
}

/* ---- Public ---- */
export const getTeams = () => request("/teams");
export const getEmployees = (team) => request(`/employees?team=${encodeURIComponent(team)}`);
export const submitStatus = (employeeId) =>
  request("/status", { method: "POST", body: { employeeId } });

/* ---- Admin ---- */
export const adminLogin = (password) =>
  request("/admin/login", { method: "POST", body: { password } });
export const getStats = () => request("/admin/stats", { admin: true });
export const getAdminEmployees = (params = {}) => {
  const q = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v)
  ).toString();
  return request(`/admin/employees${q ? "?" + q : ""}`, { admin: true });
};
export const getHistory = () => request("/admin/history", { admin: true });
export const addEmployee = (payload) =>
  request("/admin/employees", { method: "POST", body: payload, admin: true });
export const updateEmployee = (id, payload) =>
  request(`/admin/employees/${id}`, { method: "PUT", body: payload, admin: true });
export const deleteEmployee = (id) =>
  request(`/admin/employees/${id}`, { method: "DELETE", admin: true });
export const resetCampaign = (payload) =>
  request("/admin/reset", { method: "POST", body: payload, admin: true });

export async function uploadEmployees(team, file) {
  const fd = new FormData();
  fd.append("team", team);
  fd.append("file", file);
  return request("/admin/upload", { method: "POST", body: fd, admin: true });
}

export function exportReport(format, params = {}) {
  const q = new URLSearchParams({ format, ...params }).toString();
  return request(`/admin/export?${q}`, { admin: true, raw: true }).then(async (res) => {
    if (!res.ok) throw new Error("Export failed");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  });
}
