export interface User {
  id: string;
  email: string;
  username: string;
  role: "user" | "reviewer" | "admin";
  organization: string | null;
  is_active: boolean;
  created_at: string;
}

export type SubmissionMode = "huggingface" | "api" | "file" | "cli";

export interface ModelSummary {
  id: string;
  name: string;
  model_type: string;
  framework: string;
  status: string;
  submission_mode: SubmissionMode | null;
  created_at: string;
}

export interface ModelDetail extends ModelSummary {
  submitter_id: string;
  description: string | null;
  input_schema: Record<string, unknown>;
  output_schema: Record<string, unknown>;
  metadata_: Record<string, unknown>;
  updated_at: string;
}

export interface Attack {
  id: string;
  contributor_id: string;
  name: string;
  slug: string;
  description: string | null;
  attack_type: string;
  target_model_types: string[];
  implementation: string;
  parameters: Record<string, unknown>;
  status: string;
  is_featured: boolean;
  created_at: string;
}

export interface EvaluationResult {
  id: string;
  evaluation_id: string;
  robustness_score: number;
  clean_accuracy: number | null;
  attack_success_rate: number;
  perturbation_budget: number | null;
  sample_count: number;
  raw_results: Record<string, unknown>;
  notes: string | null;
  computed_at: string;
}

export interface Evaluation {
  id: string;
  model_id: string;
  attack_id: string;
  requested_by: string;
  parameters: Record<string, unknown>;
  status: "queued" | "running" | "completed" | "failed" | "timeout";
  celery_task_id: string | null;
  started_at: string | null;
  completed_at: string | null;
  error_message: string | null;
  created_at: string;
  result: EvaluationResult | null;
}

export interface LeaderboardEntry {
  rank: number;
  model_id: string;
  model_name: string;
  model_type: string;
  organization: string | null;
  overall_score: number;
  ml_robustness_score: number | null;
  llm_robustness_score: number | null;
  attacks_survived: number;
  attacks_tested: number;
  score_breakdown: Record<string, number>;
  last_computed_at: string;
  submission_mode: SubmissionMode | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface PlatformStats {
  total_models: number;
  total_attacks: number;
  total_evaluations: number;
  total_contributors: number;
}
