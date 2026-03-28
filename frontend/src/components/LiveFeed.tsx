"use client";
import { useLiveEvents, type ArenaEvent } from "@/hooks/useLiveEvents";
import { Wifi, WifiOff, Zap, Trophy, FlaskConical, AlertCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

function scoreColor(score: number): string {
  if (score >= 0.7) return "#16a34a";
  if (score >= 0.4) return "#ca8a04";
  return "#dc2626";
}

function EventRow({ event }: { event: ArenaEvent }) {
  if (event.type === "evaluation_completed") {
    const d = event.data;
    const pct = Math.round(d.robustness_score * 100);
    return (
      <div className="flex items-start gap-3 py-2.5" style={{ borderBottom: "1px solid var(--border-muted)" }}>
        <div
          className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5"
          style={{ background: "var(--accent-bg)" }}
        >
          <Zap className="w-3.5 h-3.5" style={{ color: "var(--accent)" }} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium text-xs truncate max-w-[140px]" style={{ color: "var(--text)" }}>{d.model_name}</span>
            <span className="text-xs" style={{ color: "var(--text-3)" }}>vs</span>
            <span className="text-xs font-mono" style={{ color: "var(--text-2)" }}>{d.attack_slug}</span>
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="text-sm font-bold tabular-nums" style={{ color: scoreColor(d.robustness_score) }}>
              {pct}% robust
            </span>
            <span className="text-xs" style={{ color: "var(--text-3)" }}>
              {Math.round(d.attack_success_rate * 100)}% ASR
            </span>
          </div>
        </div>
        <span className="text-xs shrink-0 tabular-nums" style={{ color: "var(--text-3)" }}>
          {new Date(d.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
      </div>
    );
  }

  if (event.type === "evaluation_started") {
    const d = event.data;
    return (
      <div className="flex items-center gap-3 py-2" style={{ borderBottom: "1px solid var(--border-muted)" }}>
        <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse shrink-0" />
        <span className="text-xs min-w-0 truncate" style={{ color: "var(--text-2)" }}>
          <span style={{ color: "var(--text)" }}>{d.model_name}</span> running{" "}
          <span className="font-mono">{d.attack_slug}</span>…
        </span>
      </div>
    );
  }

  if (event.type === "evaluation_failed") {
    return (
      <div className="flex items-center gap-2 py-2" style={{ borderBottom: "1px solid var(--border-muted)" }}>
        <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
        <span className="text-xs text-red-600">Evaluation failed</span>
      </div>
    );
  }

  if (event.type === "leaderboard_updated") {
    const top = event.data.top[0];
    return (
      <div className="flex items-center gap-2 py-2" style={{ borderBottom: "1px solid var(--border-muted)" }}>
        <Trophy className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
        <span className="text-xs" style={{ color: "var(--text-2)" }}>
          Leaderboard updated —{" "}
          <span style={{ color: "var(--text)" }}>{top?.model_name}</span>{" "}
          leads at {top ? Math.round(top.overall_score * 100) : "?"}%
        </span>
      </div>
    );
  }

  if (event.type === "autoresearch_discovery") {
    const d = event.data;
    return (
      <div className="flex items-start gap-2 py-2" style={{ borderBottom: "1px solid var(--border-muted)", background: "var(--accent-bg)" }}>
        <FlaskConical className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: "var(--accent)" }} />
        <div className="text-xs">
          <span className="font-medium" style={{ color: "var(--accent-text)" }}>AutoResearch</span>
          <span style={{ color: "var(--text-2)" }}> scanned {d.papers_scanned} papers → </span>
          <span style={{ color: "var(--text)" }}>{d.attacks_submitted} new attacks</span>
          {d.discoveries[0] && (
            <span style={{ color: "var(--text-3)" }}> · "{d.discoveries[0].title}"</span>
          )}
        </div>
      </div>
    );
  }
  return null;
}

export function LiveFeed() {
  const { events, connected, activeConnections, clearEvents } = useLiveEvents();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (events.some((e) => e.type === "leaderboard_updated")) {
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard-stats"] });
    }
  }, [events, queryClient]);

  return (
    <div
      className="overflow-hidden flex flex-col h-full rounded-xl"
      style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${connected ? "bg-green-500 animate-pulse" : "bg-gray-400"}`} />
          <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>Live Feed</span>
          {connected && activeConnections > 0 && (
            <span className="text-xs" style={{ color: "var(--text-3)" }}>
              {activeConnections} watching
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {connected
            ? <Wifi className="w-3.5 h-3.5 text-green-500" />
            : <WifiOff className="w-3.5 h-3.5" style={{ color: "var(--text-3)" }} />
          }
          {events.length > 0 && (
            <button
              onClick={clearEvents}
              className="text-xs transition-colors"
              style={{ color: "var(--text-3)" }}
              onMouseOver={(e) => (e.currentTarget.style.color = "var(--text-2)")}
              onMouseOut={(e) => (e.currentTarget.style.color = "var(--text-3)")}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Event stream */}
      <div className="flex-1 overflow-y-auto px-4 min-h-0">
        {events.length === 0 ? (
          <div className="py-10 text-center text-sm" style={{ color: "var(--text-3)" }}>
            {connected ? "Waiting for evaluations…" : "Connecting…"}
          </div>
        ) : (
          events.map((event, i) => <EventRow key={i} event={event} />)
        )}
      </div>
    </div>
  );
}
