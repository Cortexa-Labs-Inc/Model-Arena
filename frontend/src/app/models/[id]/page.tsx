"use client";
import { useQuery } from "@tanstack/react-query";
import { models as modelsApi, leaderboard } from "@/lib/api";
import { useParams } from "next/navigation";
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip } from "recharts";
import { CheckCircle, XCircle, Clock, Loader } from "lucide-react";

function StatusIcon({ status }: { status: string }) {
  if (status === "completed") return <CheckCircle className="w-4 h-4 text-green-600" />;
  if (status === "failed" || status === "timeout") return <XCircle className="w-4 h-4 text-red-600" />;
  if (status === "running") return <Loader className="w-4 h-4 text-blue-600 animate-spin" />;
  return <Clock className="w-4 h-4" style={{ color: "var(--text-3)" }} />;
}

export default function ModelDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data: model } = useQuery({ queryKey: ["model", id], queryFn: () => modelsApi.get(id) });
  const { data: lbEntry } = useQuery({ queryKey: ["lb", id], queryFn: () => leaderboard.getModel(id), retry: false });
  const { data: evals } = useQuery({
    queryKey: ["evals", id],
    queryFn: () => modelsApi.evaluations(id),
    refetchInterval: 5000,
  });

  const radarData = lbEntry
    ? Object.entries(lbEntry.score_breakdown).map(([slug, score]) => ({
        attack: slug,
        score: Math.round((score as number) * 100),
      }))
    : [];

  if (!model) return <div style={{ color: "var(--text-3)" }}>Loading...</div>;

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold" style={{ color: "var(--text)" }}>{model.name}</h1>
        <p className="mt-1" style={{ color: "var(--text-2)" }}>{model.description ?? "No description."}</p>
        <div className="flex gap-2 mt-3">
          <span className="badge" style={{ background: "var(--bg-surface)", color: "var(--text-2)" }}>{model.model_type.replace("_", " ")}</span>
          <span className="badge" style={{ background: "var(--bg-surface)", color: "var(--text-2)" }}>{model.framework}</span>
          <span
            className="badge"
            style={{
              background: model.status === "active" ? "rgba(34,197,94,0.1)" : "rgba(202,138,4,0.1)",
              color: model.status === "active" ? "#15803d" : "#a16207",
            }}
          >
            {model.status.replace("_", " ")}
          </span>
        </div>
      </div>

      {lbEntry && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="card space-y-4">
            <h2 className="font-semibold text-lg" style={{ color: "var(--text)" }}>Robustness Scores</h2>
            <div className="space-y-3">
              {[
                { label: "Overall", value: lbEntry.overall_score },
                { label: "ML attacks", value: lbEntry.ml_robustness_score },
                { label: "LLM attacks", value: lbEntry.llm_robustness_score },
              ].map(({ label, value }) => value != null && (
                <div key={label}>
                  <div className="flex justify-between text-sm mb-1">
                    <span style={{ color: "var(--text-2)" }}>{label}</span>
                    <span className="font-medium" style={{ color: "var(--text)" }}>{Math.round(value * 100)}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full" style={{ background: "var(--bg-surface)" }}>
                    <div
                      className={`h-full rounded-full ${value >= 0.7 ? "bg-green-600" : value >= 0.4 ? "bg-yellow-500" : "bg-red-600"}`}
                      style={{ width: `${Math.round(value * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs" style={{ color: "var(--text-3)" }}>
              Rank #{lbEntry.rank} · {lbEntry.attacks_survived}/{lbEntry.attacks_tested} attacks survived
            </p>
          </div>

          {radarData.length > 0 && (
            <div className="card">
              <h2 className="font-semibold text-lg mb-3" style={{ color: "var(--text)" }}>Per-Attack Breakdown</h2>
              <ResponsiveContainer width="100%" height={200}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="attack" tick={{ fill: "var(--text-3)", fontSize: 10 }} />
                  <Radar dataKey="score" stroke="var(--accent)" fill="var(--accent)" fillOpacity={0.15} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--bg-card)",
                      border: "1px solid var(--border)",
                      color: "var(--text)",
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {evals && (
        <div className="card space-y-4">
          <h2 className="font-semibold text-lg" style={{ color: "var(--text)" }}>Evaluation History</h2>
          {evals.items.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--text-3)" }}>No evaluations yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr
                  className="text-xs uppercase"
                  style={{ color: "var(--text-3)", borderBottom: "1px solid var(--border)" }}
                >
                  <th className="text-left py-2">Status</th>
                  <th className="text-left py-2">Attack</th>
                  <th className="text-left py-2">Robustness</th>
                  <th className="text-left py-2">ASR</th>
                  <th className="text-left py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {evals.items.map((ev) => (
                  <tr key={ev.id} style={{ borderBottom: "1px solid var(--border-muted)" }}>
                    <td className="py-2"><StatusIcon status={ev.status} /></td>
                    <td className="py-2 font-mono text-xs" style={{ color: "var(--text-2)" }}>{ev.attack_id.slice(0, 8)}</td>
                    <td className="py-2 tabular-nums" style={{ color: "var(--text)" }}>
                      {ev.result ? `${Math.round(ev.result.robustness_score * 100)}%` : "—"}
                    </td>
                    <td className="py-2 tabular-nums" style={{ color: "var(--text-2)" }}>
                      {ev.result ? `${Math.round(ev.result.attack_success_rate * 100)}%` : "—"}
                    </td>
                    <td className="py-2 text-xs" style={{ color: "var(--text-3)" }}>{new Date(ev.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
