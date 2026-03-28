"use client";
import { useQuery } from "@tanstack/react-query";
import { leaderboard } from "@/lib/api";
import { Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LiveFeed } from "@/components/LiveFeed";

// ─── Types ─────────────────────────────────────────────────────────────────

type Category = "all" | "image_classifier" | "text_classifier" | "llm_api" | "object_detector" | "tabular" | "other";
type SortKey  = "overall" | "ml" | "llm" | "survived";

const CATEGORIES: { id: Category; label: string; emoji: string }[] = [
  { id: "all",              label: "All Models",        emoji: "🏆" },
  { id: "image_classifier", label: "Image Classifiers", emoji: "🖼️" },
  { id: "text_classifier",  label: "Text Classifiers",  emoji: "📝" },
  { id: "llm_api",          label: "LLMs",              emoji: "🤖" },
  { id: "object_detector",  label: "Object Detectors",  emoji: "🔍" },
  { id: "tabular",          label: "Tabular",           emoji: "📊" },
];

// ─── Helpers ────────────────────────────────────────────────────────────────

function ScoreBar({ score, width = 20 }: { score: number; width?: number }) {
  const pct = Math.round(score * 100);
  const color = pct >= 70 ? "#16a34a" : pct >= 40 ? "#ca8a04" : "#dc2626";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 rounded-full flex-shrink-0" style={{ width: width, background: "var(--bg-surface)" }}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="text-xs tabular-nums w-8" style={{ color: "var(--text-2)" }}>{pct}%</span>
    </div>
  );
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return <span className="text-base">🥇</span>;
  if (rank === 2) return <span className="text-base">🥈</span>;
  if (rank === 3) return <span className="text-base">🥉</span>;
  return <span className="tabular-nums text-xs w-5 text-center" style={{ color: "var(--text-3)" }}>{rank}</span>;
}

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  image_classifier: { bg: "rgba(59,130,246,0.1)",  text: "#1d4ed8" },
  text_classifier:  { bg: "rgba(168,85,247,0.1)",  text: "#7e22ce" },
  llm_api:          { bg: "rgba(99,102,241,0.1)",  text: "#4338ca" },
  object_detector:  { bg: "rgba(34,197,94,0.1)",   text: "#15803d" },
  tabular:          { bg: "rgba(234,88,12,0.1)",   text: "#c2410c" },
  other:            { bg: "var(--bg-surface)",      text: "#8a8a7e" },
};

const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: "overall",  label: "Overall score" },
  { id: "ml",       label: "ML robustness" },
  { id: "llm",      label: "LLM robustness" },
  { id: "survived", label: "Attacks survived" },
];

// ─── Page ───────────────────────────────────────────────────────────────────

export default function LeaderboardPage() {
  const [category, setCategory] = useState<Category>("all");
  const [sortBy, setSortBy]     = useState<SortKey>("overall");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: () => leaderboard.list({ limit: 100 }),
    refetchInterval: 30_000,
  });
  const { data: stats } = useQuery({
    queryKey: ["leaderboard-stats"],
    queryFn: leaderboard.stats,
    refetchInterval: 60_000,
  });

  // Filter + sort client-side (data comes in once, re-filtered locally)
  const filtered = (data?.items ?? [])
    .filter((e) => category === "all" || e.model_type === category)
    .sort((a, b) => {
      if (sortBy === "ml")       return (b.ml_robustness_score  ?? 0) - (a.ml_robustness_score  ?? 0);
      if (sortBy === "llm")      return (b.llm_robustness_score ?? 0) - (a.llm_robustness_score ?? 0);
      if (sortBy === "survived") return (b.attacks_survived     ?? 0) - (a.attacks_survived     ?? 0);
      return b.overall_score - a.overall_score;
    })
    .map((e, i) => ({ ...e, rank: i + 1 }));           // re-rank within category

  // Category counts
  const counts = (data?.items ?? []).reduce<Record<string, number>>((acc, e) => {
    acc[e.model_type] = (acc[e.model_type] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div>
          <p className="section-label mb-2"><Trophy className="w-3 h-3" /> Rankings</p>
          <h1 className="text-4xl font-bold" style={{ color: "var(--text)" }}>Leaderboard</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-2)" }}>
            Real-time adversarial robustness scores · worldwide
          </p>
        </div>
        {stats && (
          <div className="flex gap-6">
            {[
              { label: "Models", value: stats.total_models },
              { label: "Attacks", value: stats.total_attacks },
              { label: "Evaluations", value: stats.total_evaluations },
              { label: "Contributors", value: stats.total_contributors },
            ].map(({ label, value }) => (
              <div key={label} className="text-center min-w-[52px]">
                <div className="text-2xl font-bold tabular-nums" style={{ color: "var(--text)" }}>{value.toLocaleString()}</div>
                <div className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>{label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Category tabs */}
      <div className="flex items-center gap-1 flex-wrap">
        {CATEGORIES.map(({ id, label, emoji }) => {
          const count = id === "all"
            ? (data?.items.length ?? 0)
            : (counts[id] ?? 0);
          const active = category === id;
          return (
            <button
              key={id}
              onClick={() => setCategory(id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
              style={{
                background: active ? "var(--accent-bg)" : "transparent",
                color:      active ? "var(--accent-text)" : "var(--text-2)",
                border:     active ? "1px solid rgba(46,38,204,0.2)" : "1px solid transparent",
              }}
              onMouseOver={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = "var(--bg-surface)"; }}
              onMouseOut={(e)  => { if (!active) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <span>{emoji}</span>
              {label}
              {count > 0 && (
                <span
                  className="text-xs tabular-nums px-1.5 py-0.5 rounded-full"
                  style={{ background: active ? "rgba(46,38,204,0.15)" : "var(--bg-surface)", color: active ? "var(--accent-text)" : "var(--text-3)" }}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Two-column layout */}
      <div className="grid xl:grid-cols-[1fr_300px] gap-6 items-start">

        {/* Table */}
        <div className="space-y-3">

          {/* Sort bar */}
          <div className="flex items-center justify-between">
            <p className="text-sm" style={{ color: "var(--text-3)" }}>
              {filtered.length} model{filtered.length !== 1 ? "s" : ""}
              {category !== "all" && ` · ${CATEGORIES.find((c) => c.id === category)?.label}`}
            </p>
            <div className="flex items-center gap-2">
              <span className="text-xs" style={{ color: "var(--text-3)" }}>Sort by</span>
              <select
                className="text-xs rounded-lg px-2 py-1.5 outline-none transition-colors"
                style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-2)" }}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
              >
                {SORT_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
            {isLoading && (
              <div className="p-8 text-center" style={{ color: "var(--text-3)" }}>Loading…</div>
            )}
            {isError && (
              <div className="p-8 text-center text-red-600">Failed to load leaderboard.</div>
            )}
            {!isLoading && filtered.length === 0 && (
              <div className="p-16 text-center space-y-3">
                <Trophy className="w-10 h-10 mx-auto" style={{ color: "var(--text-3)" }} />
                <p style={{ color: "var(--text-2)" }}>
                  {category === "all" ? "No models on the leaderboard yet." : `No ${CATEGORIES.find((c) => c.id === category)?.label.toLowerCase()} on the leaderboard yet.`}
                </p>
                <Link href="/models/submit" className="btn-primary text-sm inline-flex">
                  Submit the first model
                </Link>
              </div>
            )}
            {filtered.length > 0 && (
              <table className="w-full text-sm">
                <thead>
                  <tr
                    className="text-xs uppercase tracking-wider"
                    style={{ borderBottom: "1px solid var(--border)", color: "var(--text-3)" }}
                  >
                    <th className="text-left px-4 py-3 w-10">#</th>
                    <th className="text-left px-4 py-3">Model</th>
                    {category === "all" && <th className="text-left px-4 py-3 hidden sm:table-cell">Type</th>}
                    <th className="text-left px-4 py-3 hidden md:table-cell">Org</th>
                    <th className="text-left px-4 py-3">Score</th>
                    {(category === "all" || ["image_classifier","object_detector","tabular"].includes(category)) && (
                      <th className="text-left px-4 py-3 hidden lg:table-cell">ML</th>
                    )}
                    {(category === "all" || ["llm_api","text_classifier"].includes(category)) && (
                      <th className="text-left px-4 py-3 hidden lg:table-cell">LLM</th>
                    )}
                    <th className="text-right px-4 py-3 hidden md:table-cell">Survived</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((entry) => {
                    const tc = TYPE_COLORS[entry.model_type] ?? TYPE_COLORS.other;
                    return (
                      <tr
                        key={entry.model_id}
                        className="transition-colors"
                        style={{ borderBottom: "1px solid var(--border-muted)" }}
                        onMouseOver={(e) => (e.currentTarget.style.background = "var(--bg-surface)")}
                        onMouseOut={(e)  => (e.currentTarget.style.background = "transparent")}
                      >
                        <td className="px-4 py-3"><RankBadge rank={entry.rank} /></td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/models/${entry.model_id}`}
                            className="font-medium leading-tight block transition-colors hover:underline"
                            style={{ color: "var(--accent)" }}
                          >
                            {entry.model_name}
                          </Link>
                          {entry.submission_mode === "cli" && (
                            <span className="text-[10px] font-mono" style={{ color: "var(--text-3)" }}>on-prem eval</span>
                          )}
                          {entry.submission_mode === "huggingface" && (
                            <span className="text-[10px] font-mono" style={{ color: "var(--text-3)" }}>huggingface</span>
                          )}
                        </td>
                        {category === "all" && (
                          <td className="px-4 py-3 hidden sm:table-cell">
                            <span className="badge-sm" style={{ background: tc.bg, color: tc.text }}>
                              {entry.model_type.replace(/_/g, " ")}
                            </span>
                          </td>
                        )}
                        <td className="px-4 py-3 hidden md:table-cell text-xs" style={{ color: "var(--text-3)" }}>
                          {entry.organization ?? "—"}
                        </td>
                        <td className="px-4 py-3"><ScoreBar score={entry.overall_score} width={80} /></td>
                        {(category === "all" || ["image_classifier","object_detector","tabular"].includes(category)) && (
                          <td className="px-4 py-3 hidden lg:table-cell text-xs tabular-nums" style={{ color: "var(--text-2)" }}>
                            {entry.ml_robustness_score != null ? `${Math.round(entry.ml_robustness_score * 100)}%` : "—"}
                          </td>
                        )}
                        {(category === "all" || ["llm_api","text_classifier"].includes(category)) && (
                          <td className="px-4 py-3 hidden lg:table-cell text-xs tabular-nums" style={{ color: "var(--text-2)" }}>
                            {entry.llm_robustness_score != null ? `${Math.round(entry.llm_robustness_score * 100)}%` : "—"}
                          </td>
                        )}
                        <td className="px-4 py-3 hidden md:table-cell text-right text-xs tabular-nums" style={{ color: "var(--text-3)" }}>
                          {entry.attacks_survived}/{entry.attacks_tested}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Live feed */}
        <div className="xl:sticky xl:top-20" style={{ height: "min(580px, 80vh)" }}>
          <LiveFeed />
        </div>
      </div>

      {/* Footnote */}
      <p className="text-xs text-center" style={{ color: "var(--text-3)" }}>
        Score = Gradient-based (30%) · Black-box (25%) · Prompt injection (25%) · Jailbreak (20%) · Attacks not applicable to model type are excluded from scoring
      </p>
    </div>
  );
}
