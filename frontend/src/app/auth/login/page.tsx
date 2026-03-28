"use client";
import { useState } from "react";
import { auth } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Shield, AlertCircle } from "lucide-react";

export default function LoginPage() {
  const { refetch } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await auth.login(username, password);
      await refetch();
      router.push("/leaderboard");
    } catch {
      setError("Invalid username or password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-6">

        {/* Logo */}
        <div className="text-center space-y-3">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto"
            style={{ background: "var(--accent-bg)", border: "1px solid rgba(46,38,204,0.25)" }}
          >
            <Shield style={{ width: "22px", height: "22px", color: "var(--accent)" }} />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold" style={{ color: "var(--text)" }}>Welcome back</h1>
            <p className="text-sm mt-1" style={{ color: "var(--text-3)" }}>Sign in to your Model Arena account</p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="card space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1.5 uppercase tracking-wide" style={{ color: "var(--text-2)" }}>Username</label>
            <input
              required
              autoFocus
              autoComplete="username"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="your-username"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium uppercase tracking-wide" style={{ color: "var(--text-2)" }}>Password</label>
            </div>
            <input
              required
              type="password"
              autoComplete="current-password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div
              className="flex items-center gap-2 rounded-lg px-3 py-2"
              style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.2)" }}
            >
              <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <p className="text-xs text-red-600">{error}</p>
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 mt-1">
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="text-center text-sm" style={{ color: "var(--text-3)" }}>
          No account?{" "}
          <Link href="/auth/register" className="font-medium transition-colors" style={{ color: "var(--accent)" }}>
            Register for free
          </Link>
        </p>

      </div>
    </div>
  );
}
