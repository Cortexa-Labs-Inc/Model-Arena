"use client";
import { useQuery } from "@tanstack/react-query";
import { models } from "@/lib/api";
import Link from "next/link";
import { Plus, Server, Clock, CheckCircle, XCircle, Archive } from "lucide-react";

const STATUS_META: Record<string, { icon: typeof CheckCircle; color: string; bg: string; label: string }> = {
  active:         { icon: CheckCircle, color: "#15803d", bg: "rgba(34,197,94,0.1)",  label: "Active" },
  pending_review: { icon: Clock,       color: "#a16207", bg: "rgba(202,138,4,0.1)",  label: "Pending review" },
  rejected:       { icon: XCircle,     color: "#dc2626", bg: "rgba(239,68,68,0.1)",  label: "Rejected" },
  archived:       { icon: Archive,     color: "#6b7280", bg: "rgba(107,114,128,0.08)", label: "Archived" },
};

export default function ModelsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["models"],
    queryFn: () => models.list({ status: "active" }),
  });

  return (
    <div className="space-y-8">

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="section-label mb-2"><Server className="w-3 h-3" /> Arena</p>
          <h1 className="text-4xl font-bold" style={{ color: "var(--text)" }}>Models</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-2)" }}>
            {data ? `${data.items.length} models competing` : "All models competing in the arena"}
          </p>
        </div>
        <Link href="/models/submit" className="btn-primary text-sm shrink-0">
          <Plus className="w-4 h-4" /> Submit Model
        </Link>
      </div>

      {isLoading && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-2xl h-28 animate-pulse" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }} />
          ))}
        </div>
      )}

      {!isLoading && data && data.items.length === 0 && (
        <div
          className="rounded-2xl p-16 text-center space-y-4"
          style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
        >
          <Server className="w-10 h-10 mx-auto" style={{ color: "var(--text-3)" }} />
          <p style={{ color: "var(--text-2)" }}>No models yet.</p>
          <Link href="/models/submit" className="btn-primary text-sm inline-flex">Submit the first model</Link>
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.items.map((model) => {
            const meta = STATUS_META[model.status] ?? STATUS_META.archived;
            const StatusIcon = meta.icon;
            return (
              <Link
                key={model.id}
                href={`/models/${model.id}`}
                className="card-hover block space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold leading-tight" style={{ color: "var(--text)" }}>{model.name}</h3>
                  <span
                    className="badge-sm shrink-0 flex items-center gap-1"
                    style={{ background: meta.bg, color: meta.color }}
                  >
                    <StatusIcon style={{ width: 10, height: 10 }} />
                    {meta.label}
                  </span>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <span className="badge-sm" style={{ background: "var(--bg-surface)", color: "var(--text-2)" }}>
                    {model.model_type.replace(/_/g, " ")}
                  </span>
                  <span className="badge-sm" style={{ background: "var(--bg-surface)", color: "var(--text-2)" }}>
                    {model.framework}
                  </span>
                </div>
                <p className="text-xs" style={{ color: "var(--text-3)" }}>
                  Submitted {new Date(model.created_at).toLocaleDateString()}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
