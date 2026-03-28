import Cookies from "js-cookie";
import type {
  Attack,
  Evaluation,
  LeaderboardEntry,
  ModelDetail,
  ModelSummary,
  Page,
  PlatformStats,
  User,
} from "./types";

const BASE = "/api/v1";

function authHeaders(): HeadersInit {
  const token = Cookies.get("access_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...authHeaders(), ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Request failed");
  }
  return res.json() as Promise<T>;
}

// Auth
export const auth = {
  register: (data: { email: string; username: string; password: string; organization?: string }) =>
    request<User>("/auth/register", { method: "POST", body: JSON.stringify(data) }),

  login: async (username: string, password: string) => {
    const form = new URLSearchParams({ username, password });
    const res = await fetch(`${BASE}/auth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    if (!res.ok) throw new Error("Login failed");
    const data: { access_token: string } = await res.json();
    Cookies.set("access_token", data.access_token, { expires: 1 });
    return data;
  },

  me: () => request<User>("/auth/me"),
  logout: () => Cookies.remove("access_token"),
};

// Leaderboard
export const leaderboard = {
  list: (params?: { model_type?: string; page?: number; limit?: number }) =>
    request<Page<LeaderboardEntry>>(
      `/leaderboard?${new URLSearchParams(params as Record<string, string>).toString()}`
    ),
  stats: () => request<PlatformStats>("/leaderboard/stats"),
  getModel: (modelId: string) => request<LeaderboardEntry>(`/leaderboard/${modelId}`),
};

// Models
export const models = {
  list: (params?: { model_type?: string; status?: string; page?: number }) =>
    request<Page<ModelSummary>>(
      `/models?${new URLSearchParams(params as Record<string, string>).toString()}`
    ),
  get: (id: string) => request<ModelDetail>(`/models/${id}`),
  submit: (formData: FormData) =>
    fetch(`${BASE}/models`, {
      method: "POST",
      headers: authHeaders(),
      body: formData,
    }).then((r) => r.json() as Promise<ModelDetail>),
  evaluate: (modelId: string, attackIds: string[], parameters?: Record<string, unknown>) =>
    request<Evaluation[]>(`/models/${modelId}/evaluate`, {
      method: "POST",
      body: JSON.stringify({ attack_ids: attackIds, parameters: parameters ?? {} }),
    }),
  evaluations: (modelId: string, page?: number) =>
    request<Page<Evaluation>>(`/models/${modelId}/evaluations?page=${page ?? 1}`),
};

// Attacks
export const attacks = {
  list: (params?: { attack_type?: string; page?: number }) =>
    request<Page<Attack>>(
      `/attacks?${new URLSearchParams(params as Record<string, string>).toString()}`
    ),
  get: (id: string) => request<Attack>(`/attacks/${id}`),
  submit: (formData: FormData) =>
    fetch(`${BASE}/attacks`, {
      method: "POST",
      headers: authHeaders(),
      body: formData,
    }).then((r) => r.json() as Promise<Attack>),
  approve: (id: string) =>
    request<Attack>(`/attacks/${id}/approve`, { method: "PATCH" }),
  reject: (id: string, reason: string) =>
    request<Attack>(`/attacks/${id}/reject`, { method: "PATCH", body: JSON.stringify({ reason }) }),
};

// Evaluations
export const evaluations = {
  get: (id: string) => request<Evaluation>(`/evaluations/${id}`),
};
