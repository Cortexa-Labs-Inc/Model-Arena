"use client";
import { useQuery } from "@tanstack/react-query";
import { attacks } from "@/lib/api";
import Link from "next/link";
import { useState } from "react";
import { Zap, Github, Search, ExternalLink } from "lucide-react";
import type { Attack } from "@/lib/types";

const TYPE_META: Record<string, { label: string; bg: string; text: string; border: string; dot: string }> = {
  gradient_based:   { label: "Gradient-Based",  bg: "rgba(220,38,38,0.08)",   text: "#b91c1c", border: "rgba(220,38,38,0.2)",   dot: "bg-red-600" },
  black_box:        { label: "Black-Box",        bg: "rgba(234,88,12,0.08)",   text: "#c2410c", border: "rgba(234,88,12,0.2)",   dot: "bg-orange-600" },
  prompt_injection: { label: "Prompt Injection", bg: "rgba(202,138,4,0.08)",   text: "#a16207", border: "rgba(202,138,4,0.2)",   dot: "bg-yellow-600" },
  jailbreak:        { label: "Jailbreak",        bg: "rgba(147,51,234,0.08)",  text: "#7e22ce", border: "rgba(147,51,234,0.2)",  dot: "bg-purple-700" },
  data_poisoning:   { label: "Data Poisoning",   bg: "rgba(219,39,119,0.08)",  text: "#be185d", border: "rgba(219,39,119,0.2)",  dot: "bg-pink-700" },
  other:            { label: "Other",            bg: "var(--bg-surface)",       text: "var(--text-3)", border: "var(--border)", dot: "bg-gray-400" },
};

const FILTERS = ["All", "gradient_based", "black_box", "prompt_injection", "jailbreak", "other"] as const;
type Filter = typeof FILTERS[number];

function AttackCard({ attack }: { attack: Attack }) {
  const meta = TYPE_META[attack.attack_type] ?? TYPE_META.other;
  return (
    <div className="card-hover space-y-4 group">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold group-hover:text-[var(--accent)] transition-colors" style={{ color: "var(--text)" }}>{attack.name}</h3>
            {attack.is_featured && (
              <span className="badge-sm" style={{ background: "var(--accent-bg)", color: "var(--accent-text)", border: "1px solid rgba(46,38,204,0.2)" }}>Featured</span>
            )}
            {attack.implementation === "community_script" && (
              <span className="badge-sm flex items-center gap-1" style={{ background: "rgba(59,130,246,0.08)", color: "#1d4ed8", border: "1px solid rgba(59,130,246,0.2)" }}>
                <Github className="w-2.5 h-2.5" /> community
              </span>
            )}
          </div>
          <p className="text-xs font-mono mt-0.5" style={{ color: "var(--text-3)" }}>{attack.slug}</p>
        </div>
      </div>

      <p className="text-sm leading-relaxed line-clamp-2" style={{ color: "var(--text-2)" }}>{attack.description ?? "No description."}</p>

      <div className="flex flex-wrap gap-2 pt-1">
        <span className="badge text-xs" style={{ background: meta.bg, color: meta.text, border: `1px solid ${meta.border}` }}>
          <span className={`w-1.5 h-1.5 rounded-full mr-1.5 inline-block ${meta.dot}`} />
          {meta.label}
        </span>
        {attack.target_model_types.slice(0, 2).map((t) => (
          <span key={t} className="badge-sm" style={{ background: "var(--bg-surface)", color: "var(--text-3)" }}>{t.replace(/_/g, " ")}</span>
        ))}
        {attack.target_model_types.length > 2 && (
          <span className="badge-sm" style={{ background: "var(--bg-surface)", color: "var(--text-3)" }}>+{attack.target_model_types.length - 2}</span>
        )}
      </div>
    </div>
  );
}

export default function AttacksPage() {
  const [filter, setFilter] = useState<Filter>("All");
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["attacks"],
    queryFn: () => attacks.list({ page: 1 }),
  });

  const filtered = data?.items.filter((a) => {
    const matchType = filter === "All" || a.attack_type === filter;
    const matchSearch = !search || a.name.toLowerCase().includes(search.toLowerCase()) || a.slug.includes(search.toLowerCase());
    return matchType && matchSearch;
  }) ?? [];

  return (
    <div className="space-y-8">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <p className="section-label mb-2"><Zap className="w-3 h-3" /> Benchmark</p>
          <h1 className="text-3xl font-display font-bold" style={{ color: "var(--text)" }}>Attack Catalog</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-2)" }}>
            {data ? `${data.items.length} approved attacks` : "All approved attacks"} · open source · community-extensible
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <a
            href="https://github.com/your-org/model-arena/tree/main/community_attacks"
            target="_blank"
            rel="noreferrer"
            className="btn-secondary text-sm flex items-center gap-2"
          >
            <Github className="w-4 h-4" /> Contribute Attack
          </a>
        </div>
      </div>

      {/* Filter + search bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none" style={{ color: "var(--text-3)" }} />
          <input
            className="input pl-9"
            placeholder="Search attacks…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Type filter tabs */}
        <div className="flex items-center gap-1 flex-wrap">
          {FILTERS.map((f) => {
            const label = f === "All" ? "All" : (TYPE_META[f]?.label ?? f);
            const count = f === "All"
              ? data?.items.length
              : data?.items.filter((a) => a.attack_type === f).length;
            const active = filter === f;
            return (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
                style={{
                  background: active ? "var(--accent-bg)" : "transparent",
                  color: active ? "var(--accent-text)" : "var(--text-2)",
                  border: active ? "1px solid rgba(46,38,204,0.2)" : "1px solid transparent",
                }}
                onMouseOver={(e) => { if (!active) { (e.currentTarget as HTMLElement).style.background = "var(--bg-surface)"; } }}
                onMouseOut={(e) => { if (!active) { (e.currentTarget as HTMLElement).style.background = "transparent"; } }}
              >
                {f !== "All" && (
                  <span className={`w-1.5 h-1.5 rounded-full inline-block ${TYPE_META[f]?.dot}`} />
                )}
                {label}
                {count !== undefined && (
                  <span className="tabular-nums" style={{ color: "var(--text-3)" }}>{count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid */}
      {isLoading && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl h-36 animate-pulse" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }} />
          ))}
        </div>
      )}

      {!isLoading && filtered.length === 0 && (
        <div className="card text-center py-16 space-y-3">
          <Zap className="w-8 h-8 mx-auto" style={{ color: "var(--text-3)" }} />
          <p style={{ color: "var(--text-2)" }}>No attacks match your search.</p>
        </div>
      )}

      {!isLoading && filtered.length > 0 && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((attack) => <AttackCard key={attack.id} attack={attack} />)}
        </div>
      )}

      {/* GitHub CTA */}
      <div className="text-center space-y-3 py-8 rounded-2xl" style={{ background: "var(--bg-card)", border: "1px dashed var(--border)" }}>
        <Github className="w-7 h-7 mx-auto" style={{ color: "var(--text-3)" }} />
        <p className="font-semibold" style={{ color: "var(--text)" }}>Missing an attack?</p>
        <p className="text-sm max-w-sm mx-auto" style={{ color: "var(--text-2)" }}>
          Model Arena is open source. Open a PR on GitHub to add any attack — once merged it runs against every model.
        </p>
        <a
          href="https://github.com/your-org/model-arena/blob/main/CONTRIBUTING.md"
          target="_blank"
          rel="noreferrer"
          className="btn-secondary text-sm inline-flex items-center gap-2"
        >
          <ExternalLink className="w-3.5 h-3.5" /> Read the contribution guide
        </a>
      </div>

    </div>
  );
}
