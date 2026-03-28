"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Shield, Github, ChevronDown, LogOut, Server } from "lucide-react";
import { useState, useRef, useEffect } from "react";

const NAV_LINKS = [
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/attacks", label: "Attacks" },
  { href: "/models", label: "Models" },
  { href: "/docs", label: "Docs" },
];

function UserMenu({ username, onLogout }: { username: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const initial = username[0]?.toUpperCase() ?? "?";

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors"
        style={{ color: "var(--text-2)" }}
        onMouseOver={(e) => (e.currentTarget.style.background = "var(--bg-surface)")}
        onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
      >
        <span
          className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
          style={{ background: "var(--accent-bg)", color: "var(--accent-text)", border: "1px solid rgba(46,38,204,0.25)" }}
        >
          {initial}
        </span>
        <span className="hidden sm:block" style={{ color: "var(--text)" }}>{username}</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${open ? "rotate-180" : ""}`} style={{ color: "var(--text-3)" }} />
      </button>

      {open && (
        <div
          className="absolute right-0 top-full mt-2 w-44 rounded-xl overflow-hidden z-50"
          style={{ background: "var(--bg-card)", border: "1px solid var(--border)", boxShadow: "0 12px 32px rgba(14,14,11,0.12)" }}
        >
          <div className="px-3 py-2.5" style={{ borderBottom: "1px solid var(--border)" }}>
            <p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--text-3)" }}>Signed in as</p>
            <p className="text-sm font-medium truncate mt-0.5" style={{ color: "var(--text)" }}>{username}</p>
          </div>
          <div className="p-1">
            <Link
              href="/models"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors"
              style={{ color: "var(--text-2)" }}
              onMouseOver={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--bg-surface)"; (e.currentTarget as HTMLElement).style.color = "var(--text)"; }}
              onMouseOut={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--text-2)"; }}
            >
              <Server className="w-3.5 h-3.5" /> My Models
            </Link>
            <button
              onClick={() => { onLogout(); setOpen(false); }}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 rounded-lg transition-colors"
              onMouseOver={(e) => (e.currentTarget.style.background = "rgba(239,68,68,0.06)")}
              onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <LogOut className="w-3.5 h-3.5" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Nav() {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  return (
    <nav
      className="sticky top-0 z-50"
      style={{ borderBottom: "1px solid var(--border)", background: "rgba(247,245,240,0.92)", backdropFilter: "blur(12px)" }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-6">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center transition-all group-hover:scale-105"
            style={{ background: "var(--accent-bg)", border: "1px solid rgba(46,38,204,0.25)" }}
          >
            <Shield className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
          </div>
          <span className="font-bold text-base tracking-tight" style={{ color: "var(--text)" }}>
            Model <span className="text-gradient">Arena</span>
          </span>
        </Link>

        {/* Center nav */}
        <div className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map(({ href, label }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
                style={{
                  background: active ? "var(--accent-bg)" : "transparent",
                  color: active ? "var(--accent-text)" : "var(--text-2)",
                  border: active ? "1px solid rgba(46,38,204,0.2)" : "1px solid transparent",
                }}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Right */}
        <div className="flex items-center gap-2">
          <a
            href="https://github.com/your-org/model-arena"
            target="_blank"
            rel="noreferrer"
            title="View on GitHub"
            className="p-2 rounded-lg transition-colors"
            style={{ color: "var(--text-2)" }}
            onMouseOver={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--bg-surface)"; (e.currentTarget as HTMLElement).style.color = "var(--text)"; }}
            onMouseOut={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "var(--text-2)"; }}
          >
            <Github className="w-4 h-4" />
          </a>

          <div className="w-px h-5 hidden sm:block" style={{ background: "var(--border)" }} />

          {user ? (
            <UserMenu username={user.username} onLogout={logout} />
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/auth/login" className="btn-ghost px-3 py-1.5 text-sm">Sign in</Link>
              <Link href="/auth/register" className="btn-primary px-3 py-1.5 text-sm">Register</Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
