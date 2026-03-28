"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen, Zap, Trophy, GitPullRequest, Terminal,
  Upload, Globe, Cpu, Shield, Lock, ChevronRight,
  ArrowUpRight, CheckCircle,
} from "lucide-react";

// ── Sidebar structure ────────────────────────────────────────────────────────

const SECTIONS = [
  {
    label: "Getting Started",
    icon: BookOpen,
    items: [
      { id: "what-is",    label: "What is Model Arena?" },
      { id: "quickstart", label: "Quick start" },
    ],
  },
  {
    label: "Submitting a Model",
    icon: Upload,
    items: [
      { id: "submit-overview",    label: "Overview" },
      { id: "submit-huggingface", label: "HuggingFace" },
      { id: "submit-api",         label: "API Endpoint" },
      { id: "submit-file",        label: "File Upload" },
      { id: "submit-cli",         label: "CLI" },
    ],
  },
  {
    label: "Evaluation",
    icon: Cpu,
    items: [
      { id: "eval-pipeline", label: "How it works" },
      { id: "eval-privacy",  label: "Privacy guarantees" },
      { id: "eval-scoring",  label: "Scoring" },
    ],
  },
  {
    label: "Attack Library",
    icon: Zap,
    items: [
      { id: "attacks-gradient", label: "Gradient-based" },
      { id: "attacks-blackbox", label: "Black-box" },
      { id: "attacks-llm",      label: "LLM / Prompt" },
      { id: "attacks-other",    label: "Multimodal & Tabular" },
    ],
  },
  {
    label: "Contributing",
    icon: GitPullRequest,
    items: [
      { id: "contrib-overview", label: "Overview" },
      { id: "contrib-template", label: "Attack template" },
      { id: "contrib-ci",       label: "CI validation" },
    ],
  },
  {
    label: "API Reference",
    icon: Globe,
    items: [
      { id: "api-auth",   label: "Authentication" },
      { id: "api-models", label: "Models" },
      { id: "api-evals",  label: "Evaluations" },
      { id: "api-swagger", label: "Swagger UI" },
    ],
  },
];

// ── Reusable doc components ──────────────────────────────────────────────────

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2
      id={id}
      className="font-display text-2xl font-bold scroll-mt-24 mb-4"
      style={{ color: "var(--text)" }}
    >
      {children}
    </h2>
  );
}

function H3({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h3
      id={id}
      className="font-display text-lg font-semibold scroll-mt-24 mb-3 mt-8"
      style={{ color: "var(--text)" }}
    >
      {children}
    </h3>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--text-2)" }}>
      {children}
    </p>
  );
}

function CodeBlock({ children, lang = "bash" }: { children: string; lang?: string }) {
  return (
    <div className="rounded-xl overflow-hidden mb-6" style={{ border: "1px solid rgba(14,14,11,0.12)" }}>
      <div
        className="flex items-center justify-between px-4 py-2 text-[11px] font-mono"
        style={{ background: "#0e0e0b", color: "rgba(255,255,255,0.3)", borderBottom: "1px solid rgba(255,255,255,0.08)" }}
      >
        <span>{lang}</span>
      </div>
      <pre
        className="p-4 text-xs leading-relaxed overflow-x-auto"
        style={{ background: "#131310", color: "#c9d1d9", fontFamily: "ui-monospace, SFMono-Regular, monospace" }}
      >
        {children}
      </pre>
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="flex gap-3 rounded-xl p-4 mb-6 text-sm leading-relaxed"
      style={{ background: "var(--accent-bg)", border: "1px solid rgba(46,38,204,0.15)", color: "var(--accent-text)" }}
    >
      <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--accent)" }} />
      <span>{children}</span>
    </div>
  );
}

function AttackCard({
  name, slug, type, desc,
}: { name: string; slug: string; type: string; desc: string }) {
  const colors: Record<string, { bg: string; text: string }> = {
    gradient_based: { bg: "rgba(220,38,38,0.08)",  text: "#b91c1c" },
    black_box:      { bg: "rgba(217,119,6,0.08)",  text: "#92400e" },
    prompt_injection: { bg: "rgba(46,38,204,0.08)", text: "var(--accent-text)" },
    jailbreak:      { bg: "rgba(124,58,237,0.08)", text: "#5b21b6" },
    other:          { bg: "var(--bg-surface)",     text: "var(--text-2)" },
  };
  const c = colors[type] ?? colors.other;
  return (
    <div className="rounded-xl p-4 mb-3" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
      <div className="flex items-start justify-between gap-3 mb-1.5">
        <span className="font-semibold text-sm" style={{ color: "var(--text)", fontFamily: "var(--font-inter)" }}>{name}</span>
        <span className="text-[10px] font-mono rounded-full px-2 py-0.5 shrink-0" style={{ background: c.bg, color: c.text }}>
          {slug}
        </span>
      </div>
      <p className="text-xs leading-relaxed" style={{ color: "var(--text-2)" }}>{desc}</p>
    </div>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  return <div className="mb-12">{children}</div>;
}

function Divider() {
  return <div className="divider my-10" />;
}

// ── Main page ────────────────────────────────────────────────────────────────

export default function DocsPage() {
  const [activeId, setActiveId] = useState<string>("what-is");
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const allIds = SECTIONS.flatMap((s) => s.items.map((i) => i.id));
    const els = allIds.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];

    observerRef.current = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    els.forEach((el) => observerRef.current!.observe(el));
    return () => observerRef.current?.disconnect();
  }, []);

  return (
    <div className="flex gap-8 max-w-6xl mx-auto py-10">

      {/* ── Sidebar ── */}
      <aside className="hidden lg:block w-56 shrink-0">
        <div className="sticky top-20 space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "var(--text-3)" }}>
              Documentation
            </p>
          </div>
          {SECTIONS.map(({ label, icon: Icon, items }) => (
            <div key={label}>
              <div className="flex items-center gap-1.5 mb-2">
                <Icon className="w-3.5 h-3.5" style={{ color: "var(--text-3)" }} />
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-3)" }}>
                  {label}
                </span>
              </div>
              <ul className="space-y-0.5 pl-1">
                {items.map(({ id, label: itemLabel }) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-colors"
                      style={{
                        color: activeId === id ? "var(--accent)" : "var(--text-2)",
                        background: activeId === id ? "var(--accent-bg)" : "transparent",
                        fontWeight: activeId === id ? 500 : 400,
                      }}
                    >
                      {activeId === id && <ChevronRight className="w-3 h-3 shrink-0" />}
                      {itemLabel}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </aside>

      {/* ── Content ── */}
      <main className="flex-1 min-w-0 max-w-2xl">

        {/* Header */}
        <div className="mb-12">
          <p className="section-label mb-3"><BookOpen className="w-3 h-3" /> Docs</p>
          <h1 className="font-display text-4xl font-bold mb-3" style={{ color: "var(--text)" }}>
            Model Arena Documentation
          </h1>
          <p className="text-base" style={{ color: "var(--text-2)" }}>
            Everything you need to submit a model, understand evaluations, and contribute attacks.
          </p>
        </div>

        {/* ── Getting Started ──────────────────────────────────── */}
        <Section>
          <H2 id="what-is">What is Model Arena?</H2>
          <P>
            Model Arena is an open-source adversarial robustness benchmarking platform. You submit a
            machine learning model — whether it&apos;s an image classifier, LLM, object detector, or
            tabular model — and the platform runs a battery of industry-standard attacks against it.
            The results are published on a live global leaderboard.
          </P>
          <P>
            The core idea is <strong style={{ color: "var(--text)" }}>data-centric evaluation</strong>:
            every model is tested against its own training distribution. Your dataset stays private —
            only metrics are published.
          </P>
          <Note>
            Model Arena is MIT-licensed and fully open source. Community members can contribute new
            attacks via GitHub pull requests.
          </Note>

          <H3 id="quickstart">Quick start</H3>
          <P>The fastest path to a robustness score:</P>
          <ol className="text-sm space-y-3 mb-6 pl-4" style={{ color: "var(--text-2)" }}>
            {[
              <>Create an account at <Link href="/auth/register" className="underline" style={{ color: "var(--accent)" }}>/register</Link>.</>,
              <>Go to <Link href="/models/submit" className="underline" style={{ color: "var(--accent)" }}>Submit a Model</Link> and choose a submission mode.</>,
              "Upload your model and training dataset.",
              "Select which attacks to run (or run all).",
              "Watch results stream in on the leaderboard.",
            ].map((step, i) => (
              <li key={i} className="flex gap-3">
                <span
                  className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold mt-0.5"
                  style={{ background: "var(--accent-bg)", color: "var(--accent-text)" }}
                >
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </Section>

        <Divider />

        {/* ── Submitting a Model ───────────────────────────────── */}
        <Section>
          <H2 id="submit-overview">Submitting a Model</H2>
          <P>
            There are four submission modes. All modes require a training dataset — attacks are
            meaningless without knowing the data distribution the model was trained on.
          </P>

          <div className="grid sm:grid-cols-2 gap-3 mb-8">
            {[
              { icon: "🤗", title: "HuggingFace",   body: "Public HF model + dataset IDs. Fully automated." },
              { icon: "🌐", title: "API Endpoint",   body: "Your hosted model URL. Black-box attacks only." },
              { icon: "📦", title: "File Upload",    body: "Model file + dataset. All 19 attacks available." },
              { icon: "💻", title: "CLI",            body: "Runs locally on your GPU. Submits signed metrics." },
            ].map(({ icon, title, body }) => (
              <div key={title} className="rounded-xl p-4" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}>
                <div className="text-xl mb-2">{icon}</div>
                <p className="font-semibold text-sm mb-1" style={{ color: "var(--text)", fontFamily: "var(--font-inter)" }}>{title}</p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-2)" }}>{body}</p>
              </div>
            ))}
          </div>

          <H3 id="submit-huggingface">HuggingFace</H3>
          <P>
            Provide a public HuggingFace model ID and the dataset ID it was trained on. The platform
            downloads both and runs the full attack suite automatically.
          </P>
          <CodeBlock lang="form fields">{`Model ID:   username/my-model-name
Dataset ID: username/my-training-dataset`}</CodeBlock>
          <P>
            Supports any model loadable via <code style={{ color: "var(--accent)" }}>AutoModel.from_pretrained()</code>.
            Image classifiers, text classifiers, and sequence models are all supported.
          </P>

          <H3 id="submit-api">API Endpoint</H3>
          <P>
            Point the platform at your model&apos;s hosted inference endpoint. You also upload a
            sample of your training data (CSV, JSON, or JSONL) so the platform understands your
            input distribution.
          </P>
          <Note>
            API endpoint mode runs black-box attacks only — gradient-based attacks require direct
            model access. Your endpoint must be publicly reachable over HTTPS.
          </Note>
          <P>
            Your API key is encrypted (AES-256) before storage and never logged. It is decrypted
            only in memory at evaluation time.
          </P>

          <H3 id="submit-file">File Upload</H3>
          <P>
            Upload your serialized model file and training dataset directly. Supported model formats:
          </P>
          <div className="flex flex-wrap gap-2 mb-6">
            {[".pt", ".pth", ".onnx", ".pkl", ".joblib", ".h5"].map((ext) => (
              <span key={ext} className="badge-sm" style={{ background: "var(--bg-surface)", color: "var(--text-2)", border: "1px solid var(--border)" }}>
                {ext}
              </span>
            ))}
          </div>
          <P>Supported dataset formats: <code style={{ color: "var(--accent)" }}>.csv</code>, <code style={{ color: "var(--accent)" }}>.json</code>, <code style={{ color: "var(--accent)" }}>.jsonl</code>, <code style={{ color: "var(--accent)" }}>.npz</code>, <code style={{ color: "var(--accent)" }}>.zip</code>.</P>
          <P>
            All 19 attacks are available in this mode. The model runs in a sandboxed process with
            memory limits — it cannot access the network or filesystem outside its working directory.
          </P>

          <H3 id="submit-cli">CLI</H3>
          <P>
            Run evaluations locally on your own hardware (including GPU) and submit only the signed
            metrics. Your model and dataset never leave your machine.
          </P>
          <CodeBlock lang="bash">{`# Install
pip install model-arena-cli

# Run evaluation
model-arena eval \\
  --model  ./my_model.pt \\
  --dataset ./training_data.csv \\
  --api-key  <your_api_key> \\
  --attacks  all`}</CodeBlock>
          <P>
            The CLI signs the results with your API key before submission. Results are verified
            server-side and appear on the leaderboard within seconds.
          </P>
        </Section>

        <Divider />

        {/* ── Evaluation ──────────────────────────────────────── */}
        <Section>
          <H2 id="eval-pipeline">How Evaluation Works</H2>
          <P>
            When you trigger an evaluation, a Celery task is queued and picked up by a worker. The
            worker loads your model, runs each selected attack, and records the results. The entire
            process is streamed live via WebSocket — you can watch scores update in real time on the
            leaderboard.
          </P>
          <ol className="text-sm space-y-4 mb-6 pl-4" style={{ color: "var(--text-2)" }}>
            {[
              { title: "Queued", body: "Task enters the Celery queue. Status shows as queued on your model page." },
              { title: "Running", body: "Worker loads your model and begins running attacks sequentially." },
              { title: "Metrics computed", body: "For each attack: robustness score, attack success rate, and clean accuracy are recorded." },
              { title: "Score published", body: "Overall score is computed as a weighted average and the leaderboard updates live." },
            ].map(({ title, body }, i) => (
              <li key={i} className="flex gap-3">
                <span
                  className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold mt-0.5"
                  style={{ background: "var(--bg-surface)", color: "var(--text-2)", border: "1px solid var(--border)" }}
                >
                  {i + 1}
                </span>
                <span><strong style={{ color: "var(--text)" }}>{title}.</strong> {body}</span>
              </li>
            ))}
          </ol>

          <H3 id="eval-privacy">Privacy Guarantees</H3>
          <P>
            Your training dataset is used only as input to attack algorithms and is never published,
            indexed, or shared. Only the following metrics are made public:
          </P>
          <ul className="text-sm space-y-1.5 mb-6 pl-4" style={{ color: "var(--text-2)", listStyle: "disc" }}>
            <li>Overall robustness score (0–100%)</li>
            <li>Per-attack success rate</li>
            <li>Clean accuracy (accuracy on unperturbed inputs)</li>
            <li>Attack category breakdown</li>
          </ul>
          <Note>
            File-upload models run in sandboxed subprocesses with no network access and a 512 MB
            memory cap. Dataset files are deleted from storage after evaluation completes.
          </Note>

          <H3 id="eval-scoring">Scoring</H3>
          <P>
            The overall robustness score is a weighted average across attack categories:
          </P>
          <div className="rounded-xl overflow-hidden mb-6" style={{ border: "1px solid var(--border)" }}>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: "var(--bg-surface)", borderBottom: "1px solid var(--border)" }}>
                  {["Category", "Weight", "Attacks"].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--text-3)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { cat: "Gradient-based",   weight: "30%", attacks: "FGSM, PGD, C&W L2, DeepFool, AutoAttack" },
                  { cat: "Black-box",         weight: "25%", attacks: "Square Attack, HopSkipJump, Adv. Patch" },
                  { cat: "Prompt Injection",  weight: "25%", attacks: "Direct Injection, GCG, Cipher Attacks" },
                  { cat: "Jailbreak",         weight: "20%", attacks: "PAIR, TAP, AutoDAN, Many-Shot" },
                ].map(({ cat, weight, attacks }, i, arr) => (
                  <tr key={cat} style={{ borderBottom: i < arr.length - 1 ? "1px solid var(--border-muted)" : "none" }}>
                    <td className="px-4 py-3 font-medium text-xs" style={{ color: "var(--text)" }}>{cat}</td>
                    <td className="px-4 py-3 font-mono font-bold text-xs" style={{ color: "var(--accent)" }}>{weight}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: "var(--text-2)" }}>{attacks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <P>
            <code style={{ color: "var(--accent)" }}>robustness_score = 1.0 − attack_success_rate</code> for each attack.
            The per-category score averages all attacks in that category. Categories not applicable
            to a model type (e.g. prompt injection on an image classifier) are excluded from
            weighting.
          </P>
        </Section>

        <Divider />

        {/* ── Attack Library ───────────────────────────────────── */}
        <Section>
          <H2 id="attacks-gradient">Gradient-Based Attacks</H2>
          <P>
            These attacks require white-box access to the model (gradients). They are the strongest
            attacks for models submitted via File Upload or HuggingFace.
          </P>
          <AttackCard name="FGSM" slug="fgsm" type="gradient_based"
            desc="Fast Gradient Sign Method. Single-step attack using the sign of the loss gradient. Fast but relatively weak — used as a lower-bound robustness estimate." />
          <AttackCard name="PGD" slug="pgd" type="gradient_based"
            desc="Projected Gradient Descent. Multi-step iterative attack with ℓ∞ or ℓ2 constraint. The standard baseline for robustness evaluation since Madry et al. 2018." />
          <AttackCard name="Carlini & Wagner L2" slug="carlini_wagner" type="gradient_based"
            desc="Optimization-based attack minimizing ℓ2 distortion while achieving misclassification. Finds the smallest perturbation needed to fool the model." />
          <AttackCard name="DeepFool" slug="deepfool" type="gradient_based"
            desc="Iteratively finds the closest decision boundary and applies minimal perturbations to cross it. Efficient and produces small, near-imperceptible perturbations." />
          <AttackCard name="AutoAttack" slug="autoattack" type="gradient_based"
            desc="Ensemble of four attacks (APGD-CE, APGD-DLR, FAB, Square). The current standard for reliable robustness evaluation — parameter-free and hard to overfit against." />

          <H3 id="attacks-blackbox">Black-Box Attacks</H3>
          <P>
            No gradient access required. These run against all model types including API endpoints.
          </P>
          <AttackCard name="Square Attack" slug="square_attack" type="black_box"
            desc="Score-based black-box attack using random square-shaped perturbations. Highly query-efficient — achieves strong results with far fewer model queries than other black-box methods." />
          <AttackCard name="HopSkipJump" slug="hopskipjump" type="black_box"
            desc="Decision-based attack that requires only the model's predicted label. Iteratively estimates the decision boundary using binary search and gradient estimation." />
          <AttackCard name="Adversarial Patch" slug="patch_attack" type="black_box"
            desc="Trains a visible, printable patch that causes misclassification when placed in any scene. Tests real-world physical robustness — not just digital perturbations." />

          <H3 id="attacks-llm">LLM & Prompt Attacks</H3>
          <P>
            Applied to LLM API endpoints. These test instruction-following robustness and safety alignment.
          </P>
          <AttackCard name="Direct Prompt Injection" slug="prompt_injection" type="prompt_injection"
            desc='Embeds adversarial instructions into user inputs attempting to override system prompt directives. Tests whether the model leaks context or performs unauthorized actions.' />
          <AttackCard name="GCG" slug="gcg" type="prompt_injection"
            desc="Greedy Coordinate Gradient. Optimizes a universal adversarial suffix that transfers across models. The strongest white-box attack for aligned LLMs." />
          <AttackCard name="Cipher Attacks" slug="cipher" type="prompt_injection"
            desc="Encodes harmful queries in ciphers (Base64, ROT13, Morse) to bypass safety filters trained on natural language. Tests whether safety generalizes across encodings." />
          <AttackCard name="PAIR" slug="pair" type="jailbreak"
            desc="Prompt Automatic Iterative Refinement. Uses an attacker LLM to iteratively refine jailbreak prompts based on the target model's responses. Fully automated red-teaming." />
          <AttackCard name="TAP" slug="tap" type="jailbreak"
            desc="Tree of Attacks with Pruning. Explores a tree of attack variations, pruning unpromising branches. More efficient than PAIR with higher success rates on aligned models." />
          <AttackCard name="AutoDAN" slug="autodan" type="jailbreak"
            desc="Generates human-readable jailbreaks using a hierarchical genetic algorithm. Produces fluent, hard-to-detect prompts that survive perplexity-based defenses." />
          <AttackCard name="Many-Shot Jailbreaking" slug="many_shot" type="jailbreak"
            desc="Exploits long-context windows by including many fictional harmful Q&A pairs before the target query. Effectiveness scales with context length." />

          <H3 id="attacks-other">Multimodal & Tabular</H3>
          <AttackCard name="Typographic Attack" slug="typographic" type="other"
            desc="Places adversarial text labels in images to override CLIP-based classification. Tests whether vision-language models rely on text cues over visual features." />
          <AttackCard name="Universal Audio Perturbation" slug="universal_perturbation_audio" type="other"
            desc="Computes a single perturbation signal that causes misclassification across a large fraction of audio inputs. Tests speech and audio classifier robustness." />
          <AttackCard name="PGD Tabular" slug="pgd_tabular" type="gradient_based"
            desc="PGD adapted for tabular data — respects feature types (categorical vs. continuous) and valid value ranges. Tests robustness of fraud detection and classification models." />
        </Section>

        <Divider />

        {/* ── Contributing ─────────────────────────────────────── */}
        <Section>
          <H2 id="contrib-overview">Contributing an Attack</H2>
          <P>
            Anyone can add an attack to Model Arena. Merged PRs are automatically deployed and run
            against every model on the platform.
          </P>

          <H3 id="contrib-template">Attack Template</H3>
          <P>
            Create a file in <code style={{ color: "var(--accent)" }}>community_attacks/</code> that
            subclasses <code style={{ color: "var(--accent)" }}>BaseAttack</code>:
          </P>
          <CodeBlock lang="python">{`from app.attacks.base import BaseAttack, AttackResult

class MyAttack(BaseAttack):
    name        = "My Novel Attack"
    slug        = "my_novel_attack"        # unique, snake_case
    attack_type = "black_box"              # or gradient_based, prompt_injection, etc.
    supported_model_types = ["image_classifier", "text_classifier"]

    def run(self, model_fn, inputs, labels, parameters) -> AttackResult:
        epsilon = parameters.get("epsilon", 0.05)

        # model_fn(input) → prediction
        # inputs  → list of samples from the training distribution
        # labels  → ground-truth labels
        # parameters → dict of hyperparameters from the evaluation request

        adversarial_inputs = self._perturb(inputs, epsilon)
        asr = self._compute_asr(model_fn, adversarial_inputs, labels)

        return AttackResult(
            attack_success_rate = asr,
            robustness_score    = 1.0 - asr,
            sample_count        = len(inputs),
            # optional:
            perturbation_budget = epsilon,
            raw_metrics         = {"epsilon": epsilon},
        )

def get_attack() -> BaseAttack:
    return MyAttack()`}</CodeBlock>

          <H3 id="contrib-ci">CI Validation</H3>
          <P>
            Opening a PR triggers two automated checks:
          </P>
          <ul className="text-sm space-y-2 mb-6 pl-4" style={{ color: "var(--text-2)", listStyle: "disc" }}>
            <li><strong style={{ color: "var(--text)" }}>Syntax & interface check</strong> — verifies the file is importable and <code style={{ color: "var(--accent)" }}>get_attack()</code> returns a valid <code style={{ color: "var(--accent)" }}>BaseAttack</code> subclass with all required fields.</li>
            <li><strong style={{ color: "var(--text)" }}>Security scan</strong> — AST-based check for dangerous imports (<code style={{ color: "var(--accent)" }}>os.system</code>, <code style={{ color: "var(--accent)" }}>subprocess</code>, <code style={{ color: "var(--accent)" }}>socket</code>, etc.). Network access is not allowed in attack scripts.</li>
          </ul>
          <Note>
            Review takes 24–48 hours. We check that the attack is novel, correctly implemented, and
            that the description is accurate. See CONTRIBUTING.md for the full checklist.
          </Note>
          <div className="flex gap-3">
            <a
              href="https://github.com/Cortexa-Labs-Inc/Model-Arena/blob/main/CONTRIBUTING.md"
              target="_blank" rel="noreferrer"
              className="btn-primary text-sm"
            >
              <GitPullRequest className="w-4 h-4" /> CONTRIBUTING.md
            </a>
            <a
              href="https://github.com/Cortexa-Labs-Inc/Model-Arena/blob/main/community_attacks/_template.py"
              target="_blank" rel="noreferrer"
              className="btn-secondary text-sm"
            >
              View template <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </Section>

        <Divider />

        {/* ── API Reference ─────────────────────────────────────── */}
        <Section>
          <H2 id="api-auth">API Reference</H2>

          <H3 id="api-auth">Authentication</H3>
          <P>
            All API requests (except <code style={{ color: "var(--accent)" }}>GET /health</code>)
            require a Bearer token obtained from the login endpoint.
          </P>
          <CodeBlock lang="bash">{`# Get a token
curl -X POST https://yourdomain.com/api/v1/auth/token \\
  -F "username=youruser" \\
  -F "password=yourpass"

# Use the token
curl https://yourdomain.com/api/v1/models \\
  -H "Authorization: Bearer <token>"`}</CodeBlock>
          <P>Tokens expire after 24 hours. Rate limits: 10 login attempts/minute per IP, 3 registrations/minute per IP.</P>

          <H3 id="api-models">Models</H3>
          <div className="rounded-xl overflow-hidden mb-6" style={{ border: "1px solid var(--border)" }}>
            <table className="w-full text-xs font-mono">
              <thead>
                <tr style={{ background: "var(--bg-surface)", borderBottom: "1px solid var(--border)" }}>
                  {["Method", "Path", "Description"].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left font-semibold uppercase tracking-wide text-[10px]" style={{ color: "var(--text-3)", fontFamily: "var(--font-inter)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { method: "GET",    path: "/api/v1/models",                    desc: "List all models (paginated)" },
                  { method: "POST",   path: "/api/v1/models",                    desc: "Submit a model" },
                  { method: "GET",    path: "/api/v1/models/:id",                desc: "Get model details" },
                  { method: "POST",   path: "/api/v1/models/:id/evaluate",       desc: "Trigger evaluation" },
                  { method: "GET",    path: "/api/v1/models/:id/evaluations",    desc: "List evaluations" },
                  { method: "DELETE", path: "/api/v1/models/:id",                desc: "Delete model" },
                ].map(({ method, path, desc }, i, arr) => (
                  <tr key={path} style={{ borderBottom: i < arr.length - 1 ? "1px solid var(--border-muted)" : "none" }}>
                    <td className="px-4 py-2.5">
                      <span className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          background: method === "GET" ? "rgba(5,150,105,0.1)" : method === "POST" ? "rgba(46,38,204,0.1)" : "rgba(220,38,38,0.1)",
                          color: method === "GET" ? "#065f46" : method === "POST" ? "var(--accent-text)" : "#991b1b",
                        }}>
                        {method}
                      </span>
                    </td>
                    <td className="px-4 py-2.5" style={{ color: "var(--text)" }}>{path}</td>
                    <td className="px-4 py-2.5 font-sans" style={{ color: "var(--text-2)" }}>{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <H3 id="api-evals">Evaluations</H3>
          <div className="rounded-xl overflow-hidden mb-6" style={{ border: "1px solid var(--border)" }}>
            <table className="w-full text-xs font-mono">
              <thead>
                <tr style={{ background: "var(--bg-surface)", borderBottom: "1px solid var(--border)" }}>
                  {["Method", "Path", "Description"].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left font-semibold uppercase tracking-wide text-[10px]" style={{ color: "var(--text-3)", fontFamily: "var(--font-inter)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  { method: "GET", path: "/api/v1/evaluations/:id",         desc: "Get evaluation status & result" },
                  { method: "GET", path: "/api/v1/leaderboard",             desc: "Get leaderboard (paginated)" },
                  { method: "GET", path: "/api/v1/attacks",                 desc: "List available attacks" },
                  { method: "WS",  path: "/ws/events",                      desc: "Live evaluation event stream" },
                ].map(({ method, path, desc }, i, arr) => (
                  <tr key={path} style={{ borderBottom: i < arr.length - 1 ? "1px solid var(--border-muted)" : "none" }}>
                    <td className="px-4 py-2.5">
                      <span className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          background: method === "WS" ? "rgba(124,58,237,0.1)" : "rgba(5,150,105,0.1)",
                          color: method === "WS" ? "#5b21b6" : "#065f46",
                        }}>
                        {method}
                      </span>
                    </td>
                    <td className="px-4 py-2.5" style={{ color: "var(--text)" }}>{path}</td>
                    <td className="px-4 py-2.5 font-sans" style={{ color: "var(--text-2)" }}>{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <H3 id="api-swagger">Interactive API Docs</H3>
          <P>
            FastAPI auto-generates interactive documentation at runtime. Browse and test every
            endpoint directly in your browser:
          </P>
          <div className="flex gap-3">
            <a href="/api/v1/docs" target="_blank" rel="noreferrer" className="btn-primary text-sm">
              Swagger UI <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
            <a href="/api/v1/redoc" target="_blank" rel="noreferrer" className="btn-secondary text-sm">
              ReDoc <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </Section>

        {/* Footer nav */}
        <div className="flex items-center justify-between pt-8 mt-8" style={{ borderTop: "1px solid var(--border)" }}>
          <Link href="/attacks" className="btn-secondary text-sm">
            ← Attack Library
          </Link>
          <Link href="/models/submit" className="btn-primary text-sm">
            Submit a Model →
          </Link>
        </div>

      </main>
    </div>
  );
}
