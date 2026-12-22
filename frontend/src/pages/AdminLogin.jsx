import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminLogin, setToken } from "../api";
import { Lock, Loader2, LogIn } from "lucide-react";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { token } = await adminLogin(password);
      setToken(token);
      navigate("/admin");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-sm mx-auto mt-12 bg-white rounded-2xl shadow p-8">
      <div className="mx-auto w-14 h-14 rounded-full bg-brand/10 flex items-center justify-center">
        <Lock className="text-brand" size={26} />
      </div>
      <h1 className="text-xl font-bold text-center mt-4 text-slate-800">
        Admin Login
      </h1>
      <p className="text-center text-sm text-slate-500 mt-1">
        IT Head dashboard access
      </p>

      <form onSubmit={submit} className="mt-6 space-y-3">
        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:border-brand focus:ring-2 focus:ring-brand/20 outline-none"
        />
        {error && <p className="text-red-600 text-sm">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 bg-brand text-white rounded-lg py-2.5 font-medium hover:bg-brand-dark transition disabled:opacity-50"
        >
          {loading ? <Loader2 className="animate-spin" size={18} /> : <LogIn size={18} />}
          Log in
        </button>
      </form>
    </div>
  );
}
