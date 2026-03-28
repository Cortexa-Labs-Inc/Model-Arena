"use client";
import { useEffect, useRef, useState, useCallback } from "react";

export type ArenaEvent =
  | { type: "connected"; data: { active_connections: number } }
  | {
      type: "evaluation_started";
      data: {
        evaluation_id: string;
        model_id: string;
        model_name: string;
        attack_slug: string;
        attack_name: string;
        organization: string | null;
      };
    }
  | {
      type: "evaluation_completed";
      data: {
        evaluation_id: string;
        model_id: string;
        model_name: string;
        model_type: string;
        attack_slug: string;
        attack_name: string;
        attack_type: string;
        robustness_score: number;
        attack_success_rate: number;
        clean_accuracy: number | null;
        sample_count: number;
        organization: string | null;
        timestamp: string;
      };
    }
  | { type: "evaluation_failed"; data: { evaluation_id: string; error: string } }
  | {
      type: "leaderboard_updated";
      data: {
        top: Array<{
          rank: number;
          model_name: string;
          model_type: string;
          organization: string | null;
          overall_score: number;
        }>;
      };
    }
  | {
      type: "autoresearch_discovery";
      data: {
        cycle_id: string;
        papers_scanned: number;
        ideas_generated: number;
        attacks_implemented: number;
        attacks_submitted: number;
        discoveries: Array<{ title: string; benchmark_score: number; attack_type: string }>;
        timestamp: string;
      };
    };

// In production nginx proxies /ws/ → backend, so we use the same host/port as the page.
// In local dev (next dev on :3000, backend on :8000) we connect directly to :8000.
const WS_URL =
  typeof window !== "undefined"
    ? `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws/events`
    : "ws://localhost:8000/ws/events";

const MAX_EVENTS = 50;
const RECONNECT_DELAY_MS = 3000;

export function useLiveEvents() {
  const [events, setEvents] = useState<ArenaEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const [activeConnections, setActiveConnections] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>();

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);

    ws.onmessage = (e) => {
      try {
        const event: ArenaEvent = JSON.parse(e.data);
        if (event.type === "connected") {
          setActiveConnections(event.data.active_connections);
          return;
        }
        setEvents((prev) => [event, ...prev].slice(0, MAX_EVENTS));
        if (event.type === "leaderboard_updated") {
          // Optionally: invalidate leaderboard query cache here
        }
      } catch {}
    };

    ws.onclose = () => {
      setConnected(false);
      reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY_MS);
    };

    ws.onerror = () => ws.close();
  }, []);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const clearEvents = useCallback(() => setEvents([]), []);

  return { events, connected, activeConnections, clearEvents };
}
