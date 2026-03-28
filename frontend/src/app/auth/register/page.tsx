"use client";
import { useState } from "react";
import { auth } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Shield, AlertCircle, CheckCircle, Github } from "lucide-react";

const PERKS = [
  "Submit models for evaluation",
  "Track robustness scores over time",
  "Contribute community attacks",
  "Access full evaluation reports",
];

export default function RegisterPage() {
  const { refetch } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ email: "", username: "", password: "", organization: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await auth.register({ ...form, organization: form.organization || undefined });
      await auth.login(form.username, form.password);
      await refetch();
      router.push("/models/submit");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-4xl grid lg:grid-cols-[1fr_420px] gap-8 items-center">

        {/* Left: value prop */}
        <div className="hidden lg:block space-y-8">
          <div className="space-y-3">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center"
              style={{ background: "var(--accent-bg)", border: "1px solid rgba(46,38,204,0.25)" }}
            >
              <Shield style={{ width: "22px", height: "22px", color: "var(--accent)" }} />
            </div>
            <h2 className="text-3xl font-display font-bold leading-tight" style={{ color: "var(--text)" }}>
              Benchmark your model<br />against the world
            </h2>
            <p className="leading-relaxed text-sm" style={{ color: "var(--text-2)" }}>
              Model Arena is the open-source adversarial robustness platform.
              Join researchers and developers benchmarking AI models against
              state-of-the-art attacks.
            </p>
          </div>

          <ul className="space-y-3">
            {PERKS.map((perk) => (
              <li key={perk} className="flex items-center gap-3 text-sm" style={{ color: "var(--text-2)" }}>
                <CheckCircle className="w-4 h-4 shrink-0 text-green-600" />
                {perk}
              </li>
            ))}
          </ul>

          <div className="rounded-xl py-4 px-5" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
            <p className="text-xs mb-2" style={{ color: "var(--text-3)" }}>Open source · Free forever</p>
            <a
              href="https://github.com/your-org/model-arena"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 text-sm transition-colors"
              style={{ color: "var(--text-2)" }}
              onMouseOver={(e) => (e.currentTarget.style.color = "var(--text)")}
              onMouseOut={(e) => (e.currentTarget.style.color = "var(--text-2)")}
            >
              <Github className="w-4 h-4" />
              github.com/your-org/model-arena
            </a>
          </div>
        </div>

        {/* Right: form */}
        <div className="space-y-5">
          <div className="text-center lg:text-left">
            <h1 className="text-2xl font-display font-bold" style={{ color: "var(--text)" }}>Create your account</h1>
            <p className="text-sm mt-1" style={{ color: "var(--text-3)" }}>Free. Open source. No credit card required.</p>
          </div>

          <form onSubmit={handleSubmit} className="card space-y-4">
            {[
              { label: "Email address", key: "email", type: "email", placeholder: "you@company.com", autocomplete: "email" },
              { label: "Username", key: "username", type: "text", placeholder: "your-username", autocomplete: "username" },
              { label: "Password", key: "password", type: "password", placeholder: "Min. 8 characters", autocomplete: "new-password" },
              { label: "Organization", key: "organization", type: "text", placeholder: "Acme AI (optional)", autocomplete: "organization" },
            ].map(({ label, key, type, placeholder, autocomplete }) => (
              <div key={key}>
                <label className="block text-xs font-medium mb-1.5 uppercase tracking-wide" style={{ color: "var(--text-2)" }}>
                  {label}
                </label>
                <input
                  type={type}
                  required={key !== "organization"}
                  autoComplete={autocomplete}
                  className="input"
                  placeholder={placeholder}
                  value={form[key as keyof typeof form]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              </div>
            ))}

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
              {loading ? "Creating account…" : "Create account"}
            </button>

            <p className="text-xs text-center" style={{ color: "var(--text-3)" }}>
              By registering you agree to the open-source project terms.
            </p>
          </form>

          <p className="text-center text-sm" style={{ color: "var(--text-3)" }}>
            Already have an account?{" "}
            <Link href="/auth/login" className="font-medium transition-colors" style={{ color: "var(--accent)" }}>
              Sign in
            </Link>
          </p>
        </div>

      </div>
    </div>
  );
}
