"use client";
import { useState } from "react";
import { models as modelsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle, CheckCircle, Upload, Server,
  Globe, HardDrive, Terminal, Copy, Check,
  Info, Shield, Zap, Lock,
} from "lucide-react";

// ─── Types ─────────────────────────────────────────────────────────────────

type SubmitMode = "huggingface" | "api" | "file" | "cli";

const MODEL_TYPES = [
  { value: "image_classifier",  label: "Image Classifier" },
  { value: "text_classifier",   label: "Text Classifier" },
  { value: "llm_api",           label: "LLM / Chat Model" },
  { value: "object_detector",   label: "Object Detector" },
  { value: "tabular",           label: "Tabular / Structured" },
  { value: "other",             label: "Other" },
];

const FRAMEWORKS = ["pytorch", "tensorflow", "sklearn", "onnx", "jax", "other"];

const HF_PLACEHOLDERS: Record<string, string> = {
  image_classifier: "google/vit-base-patch16-224",
  text_classifier:  "textattack/bert-base-uncased-SST-2",
  llm_api:          "meta-llama/Llama-2-7b-chat-hf",
  object_detector:  "facebook/detr-resnet-50",
  tabular:          "scikit-learn/tabular-playground",
  other:            "org/model-name",
};

// ─── Mode selector card ────────────────────────────────────────────────────

const MODES: { id: SubmitMode; icon: typeof Globe; label: string; tag: string; desc: string; attacks: string; privacy: string }[] = [
  {
    id: "huggingface",
    icon: Zap,
    label: "HuggingFace Model",
    tag: "Fastest",
    desc: "Specify a HF model ID and the dataset it was trained on. We load both and run all attacks against the real training distribution.",
    attacks: "All 19 attacks",
    privacy: "Public model + training dataset",
  },
  {
    id: "api",
    icon: Globe,
    label: "API Endpoint",
    tag: "Recommended for companies",
    desc: "Your model stays on your servers. Upload examples from your training distribution — attacks are crafted against your actual domain.",
    attacks: "Black-box attacks only",
    privacy: "Model never leaves your servers",
  },
  {
    id: "file",
    icon: HardDrive,
    label: "File Upload",
    tag: "All attacks",
    desc: "Upload your model + your trained dataset. Attacks are crafted against your actual data distribution. Both deleted after eval.",
    attacks: "All 19 attacks including gradient-based",
    privacy: "Files deleted after eval",
  },
  {
    id: "cli",
    icon: Terminal,
    label: "Local CLI",
    tag: "Max privacy",
    desc: "Run all attacks on your own GPU. Only cryptographically signed metrics are submitted. Your data never leaves your machine.",
    attacks: "All 19 attacks",
    privacy: "Data stays on-prem",
  },
];

// ─── Small helpers ─────────────────────────────────────────────────────────

function Label({ children, required, hint }: { children: React.ReactNode; required?: boolean; hint?: string }) {
  return (
    <div className="mb-1.5">
      <label className="block text-xs font-medium uppercase tracking-wide" style={{ color: "var(--text-2)" }}>
        {children}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {hint && <p className="text-[11px] mt-0.5" style={{ color: "var(--text-3)" }}>{hint}</p>}
    </div>
  );
}

function FileZone({ label, accept, file, onFile, hint }: {
  label: string; accept: string; file: File | null;
  onFile: (f: File | null) => void; hint?: string;
}) {
  return (
    <label
      className="flex items-center gap-3 cursor-pointer rounded-xl p-4 transition-all"
      style={{
        border: `1px dashed ${file ? "var(--accent)" : "var(--border)"}`,
        background: file ? "var(--accent-bg)" : "transparent",
      }}
    >
      <Upload className="w-5 h-5 shrink-0" style={{ color: file ? "var(--accent)" : "var(--text-3)" }} />
      <div className="flex-1 min-w-0">
        <span className="text-sm block" style={{ color: file ? "var(--accent)" : "var(--text-2)" }}>
          {file ? file.name : label}
        </span>
        {hint && !file && <span className="text-[11px]" style={{ color: "var(--text-3)" }}>{hint}</span>}
      </div>
      {file && (
        <button
          type="button"
          className="text-xs shrink-0"
          style={{ color: "var(--text-3)" }}
          onClick={(e) => { e.preventDefault(); onFile(null); }}
        >
          Remove
        </button>
      )}
      <input type="file" accept={accept} className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
    </label>
  );
}

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-xl overflow-hidden" style={{ border: "1px solid #2a2a24" }}>
      <div className="flex items-center justify-between px-4 py-2" style={{ background: "#161614", borderBottom: "1px solid #2a2a24" }}>
        <span className="text-xs font-mono" style={{ color: "#6b7280" }}>terminal</span>
        <button
          onClick={() => { navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
          className="flex items-center gap-1.5 text-xs transition-colors"
          style={{ color: copied ? "#4ade80" : "#6b7280" }}
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto" style={{ background: "#0e0e0b", color: "#d4d4d0" }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function InfoBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2 rounded-xl px-3 py-2.5" style={{ background: "var(--accent-bg)", border: "1px solid rgba(46,38,204,0.15)" }}>
      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: "var(--accent)" }} />
      <p className="text-xs leading-relaxed" style={{ color: "var(--accent-text)" }}>{children}</p>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────

export default function SubmitModelPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [mode, setMode]             = useState<SubmitMode>("huggingface");
  const [error, setError]           = useState("");
  const [submittedId, setSubmittedId] = useState("");
  const [loading, setLoading]       = useState(false);

  // Shared fields
  const [name, setName]             = useState("");
  const [description, setDescription] = useState("");
  const [modelType, setModelType]   = useState("image_classifier");

  // HuggingFace
  const [hfModelId, setHfModelId]   = useState("");
  const [hfDatasetId, setHfDatasetId] = useState("");

  // API endpoint
  const [apiUrl, setApiUrl]         = useState("");
  const [apiAuth, setApiAuth]       = useState("");
  const [sampleFile, setSampleFile] = useState<File | null>(null);
  const [inputSchema, setInputSchema]   = useState('{"image": "base64_string", "...": "..."}');
  const [outputSchema, setOutputSchema] = useState('{"logits": [...], "label": "string"}');

  // File upload
  const [modelFile, setModelFile]   = useState<File | null>(null);
  const [datasetFile, setDatasetFile] = useState<File | null>(null);
  const [framework, setFramework]   = useState("pytorch");

  if (!user) {
    return (
      <div
        className="max-w-md mx-auto mt-12 rounded-2xl p-10 text-center space-y-4"
        style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
      >
        <AlertCircle className="w-10 h-10 text-yellow-500 mx-auto" />
        <p className="font-semibold" style={{ color: "var(--text)" }}>Sign in required</p>
        <p className="text-sm" style={{ color: "var(--text-2)" }}>You must be signed in to submit a model.</p>
        <div className="flex gap-2 justify-center">
          <Link href="/auth/login" className="btn-primary text-sm">Sign in</Link>
          <Link href="/auth/register" className="btn-secondary text-sm">Register</Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const fd = new FormData();
      const metadata: Record<string, unknown> = {
        name, description: description || null,
        model_type: modelType,
        submission_mode: mode,
        metadata: {},
      };

      if (mode === "huggingface") {
        if (!hfDatasetId.trim()) { setError("Training dataset ID is required. Check the model card on Hugging Face to find it."); setLoading(false); return; }
        metadata.hf_model_id = hfModelId;
        metadata.hf_dataset_id = hfDatasetId;
        metadata.framework = "transformers";
      } else if (mode === "api") {
        if (!sampleFile) { setError("Training data sample is required. Without it, attacks can't be crafted for your domain."); setLoading(false); return; }
        metadata.api_endpoint = apiUrl;
        metadata.api_auth_header = apiAuth || null;
        metadata.framework = "api_endpoint";
        try { metadata.input_schema = JSON.parse(inputSchema); } catch { metadata.input_schema = {}; }
        try { metadata.output_schema = JSON.parse(outputSchema); } catch { metadata.output_schema = {}; }
        fd.append("sample_dataset", sampleFile);
      } else if (mode === "file") {
        metadata.framework = framework;
        if (!modelFile) { setError("Please upload a model file."); setLoading(false); return; }
        if (!datasetFile) { setError("Please upload your dataset. Attacks must be crafted against your actual data distribution."); setLoading(false); return; }
        fd.append("file", modelFile);
        fd.append("dataset", datasetFile);
      }

      fd.append("metadata", JSON.stringify(metadata));
      const result = await modelsApi.submit(fd);
      setSubmittedId(result.id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Submission failed.");
    } finally {
      setLoading(false);
    }
  };

  if (submittedId) {
    return (
      <div
        className="max-w-md mx-auto mt-12 rounded-2xl p-10 text-center space-y-5"
        style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
      >
        <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center" style={{ background: "rgba(34,197,94,0.12)" }}>
          <CheckCircle className="w-7 h-7 text-green-600" />
        </div>
        <div>
          <h2 className="text-xl font-bold" style={{ color: "var(--text)" }}>Model submitted!</h2>
          <p className="text-sm mt-2" style={{ color: "var(--text-2)" }}>
            {mode === "api"
              ? "We'll verify your endpoint responds correctly, then queue evaluation."
              : mode === "huggingface"
              ? "We're loading your model from the Hugging Face Hub. Evaluation will begin shortly."
              : "Your model is in the review queue. Evaluation begins once approved."}
          </p>
        </div>
        <button className="btn-primary w-full py-2.5" onClick={() => router.push(`/models/${submittedId}`)}>
          Track evaluation
        </button>
      </div>
    );
  }

  // CLI instructions — no form submission needed
  const cliCode = `pip install model-arena-cli

model-arena eval \\
  --model ./your_model.pt \\
  --dataset ./your_data/ \\
  --model-type ${modelType} \\
  --attacks pgd,square,fgsm,hopskipjump,deepfool \\
  --api-key ${user ? "ma_" + user.username.slice(0, 8) + "_xxxx" : "YOUR_API_KEY"}

# Results are signed and submitted automatically.
# Your model and dataset never leave this machine.`;

  const selectedModeData = MODES.find((m) => m.id === mode)!;

  return (
    <div className="max-w-3xl mx-auto space-y-8">

      {/* Header */}
      <div>
        <p className="section-label mb-2"><Server className="w-3 h-3" /> Arena</p>
        <h1 className="text-4xl font-bold" style={{ color: "var(--text)" }}>Submit a Model</h1>
        <p className="text-sm mt-2" style={{ color: "var(--text-2)" }}>
          Choose how you want to evaluate. We test your model on your data — only robustness metrics are published.
        </p>
      </div>

      {/* Mode selector */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {MODES.map(({ id, icon: Icon, label, tag, desc, attacks, privacy }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className="text-left p-4 rounded-2xl transition-all space-y-2.5"
              style={{
                background: active ? "var(--accent-bg)" : "var(--bg-card)",
                border: `1px solid ${active ? "rgba(46,38,204,0.35)" : "var(--border)"}`,
                boxShadow: active ? "0 0 0 3px rgba(46,38,204,0.08)" : "none",
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    background: active ? "rgba(46,38,204,0.15)" : "var(--bg-surface)",
                    color: active ? "var(--accent)" : "var(--text-3)",
                  }}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span
                  className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded"
                  style={{
                    background: active ? "rgba(46,38,204,0.12)" : "var(--bg-surface)",
                    color: active ? "var(--accent-text)" : "var(--text-3)",
                  }}
                >
                  {tag}
                </span>
              </div>
              <p className="font-semibold text-sm leading-tight" style={{ color: active ? "var(--accent-text)" : "var(--text)" }}>{label}</p>
              <p className="text-[11px] leading-relaxed" style={{ color: active ? "var(--accent-text)" : "var(--text-3)" }}>{desc}</p>
              <div className="space-y-1 pt-1" style={{ borderTop: `1px solid ${active ? "rgba(46,38,204,0.15)" : "var(--border-muted)"}` }}>
                <div className="flex items-center gap-1.5">
                  <Zap className="w-2.5 h-2.5 shrink-0" style={{ color: active ? "var(--accent)" : "var(--text-3)" }} />
                  <span className="text-[10px]" style={{ color: active ? "var(--accent-text)" : "var(--text-3)" }}>{attacks}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Lock className="w-2.5 h-2.5 shrink-0" style={{ color: active ? "var(--accent)" : "var(--text-3)" }} />
                  <span className="text-[10px]" style={{ color: active ? "var(--accent-text)" : "var(--text-3)" }}>{privacy}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ── CLI: no form, just instructions ─────────────────────────── */}
      {mode === "cli" && (
        <div className="space-y-6">
          <div className="rounded-2xl p-6 space-y-5" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "var(--accent-bg)" }}>
                <Shield className="w-5 h-5" style={{ color: "var(--accent)" }} />
              </div>
              <div>
                <p className="font-semibold" style={{ color: "var(--text)" }}>Maximum privacy — everything runs on your machine</p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>Your model weights and dataset never leave your infrastructure</p>
              </div>
            </div>

            <div>
              <Label hint="Select your model type so the CLI knows which attacks to run">Model type</Label>
              <select className="input" value={modelType} onChange={(e) => setModelType(e.target.value)}>
                {MODEL_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>

            <CodeBlock code={cliCode} />

            <InfoBox>
              Results are HMAC-signed with a hash of your model weights + attack parameters. This proves the eval was run honestly — no one can submit fake scores.
            </InfoBox>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            {[
              { label: "Install", desc: "Python 3.9+, PyTorch or TF installed", code: "pip install model-arena-cli" },
              { label: "Supported formats", desc: ".pt, .pth, .onnx, .pkl, .h5, .joblib", code: null },
              { label: "Dataset format", desc: "Any folder of images, CSV of text, or numpy arrays", code: null },
            ].map(({ label, desc, code }) => (
              <div key={label} className="rounded-xl p-4 space-y-1" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-3)" }}>{label}</p>
                <p className="text-sm" style={{ color: "var(--text-2)" }}>{desc}</p>
                {code && <code className="text-xs font-mono" style={{ color: "var(--accent)" }}>{code}</code>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── All other modes: form ────────────────────────────────────── */}
      {mode !== "cli" && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="rounded-2xl p-6 space-y-5" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>

            {/* ── HuggingFace fields ── */}
            {mode === "huggingface" && (
              <>
                <div>
                  <Label required hint="The model ID from huggingface.co/models — e.g. google/vit-base-patch16-224">HuggingFace model ID</Label>
                  <input
                    required
                    className="input font-mono"
                    value={hfModelId}
                    onChange={(e) => setHfModelId(e.target.value)}
                    placeholder={HF_PLACEHOLDERS[modelType] ?? "org/model-name"}
                  />
                </div>
                <div>
                  <Label required hint="The dataset this model was trained or fine-tuned on — attacks are crafted against this distribution. Find it on the model card.">Training dataset ID</Label>
                  <input
                    required
                    className="input font-mono"
                    value={hfDatasetId}
                    onChange={(e) => setHfDatasetId(e.target.value)}
                    placeholder="imagenet-1k"
                  />
                </div>
                <InfoBox>
                  We load the model and training dataset from the Hugging Face Hub and run all 19 attacks against the real training distribution. Scores appear on the leaderboard within minutes.
                </InfoBox>
              </>
            )}

            {/* ── API Endpoint fields ── */}
            {mode === "api" && (
              <>
                <div>
                  <Label required hint="Must be publicly reachable during evaluation. Accepts POST requests.">API endpoint URL</Label>
                  <input
                    required
                    className="input font-mono"
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    placeholder="https://api.your-company.com/predict"
                  />
                </div>
                <div>
                  <Label hint="e.g. Authorization: Bearer sk-xxxx — stored encrypted, deleted after eval">Auth header (optional)</Label>
                  <input
                    className="input font-mono"
                    value={apiAuth}
                    onChange={(e) => setApiAuth(e.target.value)}
                    placeholder="Authorization: Bearer xxxxxxxx"
                  />
                </div>
                <div>
                  <Label
                    required
                    hint="Examples from your training distribution. Without these, attacks can't be crafted for your specific domain — generic inputs produce meaningless results."
                  >
                    Training data sample
                  </Label>
                  <FileZone
                    label="Upload 100–500 representative examples (.csv or .json)"
                    accept=".csv,.json,.jsonl,.zip"
                    file={sampleFile}
                    onFile={setSampleFile}
                    hint="CSV: columns input,label  ·  JSON: [{input, label}, ...]  ·  Max 50 MB"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label required hint="How your endpoint expects inputs">Input format (JSON schema)</Label>
                    <textarea className="input h-20 font-mono text-xs resize-none" value={inputSchema} onChange={(e) => setInputSchema(e.target.value)} />
                  </div>
                  <div>
                    <Label required hint="What your endpoint returns">Output format (JSON schema)</Label>
                    <textarea className="input h-20 font-mono text-xs resize-none" value={outputSchema} onChange={(e) => setOutputSchema(e.target.value)} />
                  </div>
                </div>
                <InfoBox>
                  Only black-box attacks run against API endpoints (Square, HopSkipJump, SimBA, Boundary Attack + all LLM attacks). Gradient-based attacks require file upload or CLI.
                </InfoBox>
              </>
            )}

            {/* ── File Upload fields ── */}
            {mode === "file" && (
              <>
                <div>
                  <Label required hint="Model weights file. Evaluated in a sandboxed container with no network access. Deleted after eval.">Model file</Label>
                  <FileZone
                    label="Upload model file (.pt, .onnx, .pkl, .h5, .joblib)"
                    accept=".pt,.pth,.pkl,.h5,.onnx,.joblib"
                    file={modelFile}
                    onFile={setModelFile}
                    hint="Max 2 GB  ·  Deleted after evaluation"
                  />
                </div>
                <div>
                  <Label
                    required
                    hint="The dataset your model was trained/evaluated on. Attacks are crafted against your actual data distribution — generic benchmarks won't reflect real-world vulnerability."
                  >
                    Your dataset
                  </Label>
                  <FileZone
                    label="Upload your domain dataset (.csv, .zip of images, .npz)"
                    accept=".csv,.zip,.npz,.json,.jsonl"
                    file={datasetFile}
                    onFile={setDatasetFile}
                    hint="Max 2 GB  ·  Deleted after evaluation  ·  Only metrics are stored"
                  />
                  {!datasetFile && (
                    <div
                      className="flex gap-2 rounded-xl px-3 py-2.5 mt-2"
                      style={{ background: "rgba(202,138,4,0.06)", border: "1px solid rgba(202,138,4,0.2)" }}
                    >
                      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-yellow-600" />
                      <p className="text-xs leading-relaxed text-yellow-700">
                        A dataset is required. Attacks crafted on generic benchmarks (ImageNet, SST-2) won't reveal vulnerabilities in your specific domain — a fraud model needs fraud data, a medical classifier needs medical images.
                      </p>
                    </div>
                  )}
                </div>
                <div>
                  <Label required>Framework</Label>
                  <select className="input" value={framework} onChange={(e) => setFramework(e.target.value)}>
                    {FRAMEWORKS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
                <InfoBox>
                  All 19 attacks run — including gradient-based FGSM, PGD, C&W, AutoAttack, and DeepFool. Your model file and dataset are deleted from our servers immediately after evaluation completes.
                </InfoBox>
              </>
            )}
          </div>

          {/* Shared metadata */}
          <div className="rounded-2xl p-6 space-y-5" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--text-3)" }}>Model details</p>

            <div>
              <Label required>Display name</Label>
              <input
                required
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={mode === "huggingface" ? "e.g. ViT-B/16 (ImageNet)" : "e.g. FraudNet v2 — Adversarially Trained"}
              />
            </div>

            <div>
              <Label>Description</Label>
              <textarea
                className="input h-20 resize-none"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Architecture, training details, paper link, what makes this model interesting…"
              />
            </div>

            <div>
              <Label required>Model type</Label>
              <select className="input" value={modelType} onChange={(e) => setModelType(e.target.value)}>
                {MODEL_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </div>

          {error && (
            <div
              className="flex items-center gap-2 rounded-xl px-4 py-3"
              style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.2)" }}
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
            {loading ? "Submitting…" : mode === "huggingface" ? "Load & Evaluate Model" : mode === "api" ? "Register Endpoint & Evaluate" : "Upload & Evaluate"}
          </button>
        </form>
      )}
    </div>
  );
}
