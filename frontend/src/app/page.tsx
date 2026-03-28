import Link from "next/link";
import {
  Shield, Zap, Trophy, GitPullRequest, Star,
  CheckCircle, Lock, Cpu, FlaskConical, Activity, Github, ArrowUpRight,
} from "lucide-react";

/* ─── Mock leaderboard for hero ─── */
const MOCK_LB = [
  { rank: 1, name: "GPT-Shield v2",   org: "OpenAI",    score: 87, delta: "+3" },
  { rank: 2, name: "RobustViT-L",     org: "Google",    score: 79, delta: "+1" },
  { rank: 3, name: "ArmorBERT-XL",    org: "Meta AI",   score: 71, delta: "—"  },
  { rank: 4, name: "DefenseNet-50",   org: "Anthropic", score: 64, delta: "-2" },
  { rank: 5, name: "SecureResNet",    org: "Microsoft", score: 51, delta: "+5" },
];

function ProductMockup() {
  return (
    <div
      className="w-full rounded-2xl overflow-hidden"
      style={{
        background: "#0e0e12",
        border: "1px solid rgba(255,255,255,0.1)",
        boxShadow: "0 30px 80px rgba(14,14,11,0.25), 0 0 0 1px rgba(255,255,255,0.04)",
      }}
    >
      {/* Browser bar */}
      <div className="flex items-center gap-3 px-5 py-3.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.07)", background: "#0a0a0f" }}>
        <div className="flex gap-1.5">
          <span className="w-3 h-3 rounded-full bg-red-500/50" />
          <span className="w-3 h-3 rounded-full bg-yellow-500/50" />
          <span className="w-3 h-3 rounded-full bg-green-500/50" />
        </div>
        <div className="flex-1 text-center">
          <span className="text-xs font-mono rounded-md px-3 py-1" style={{ color: "rgba(255,255,255,0.3)", background: "#18181f" }}>
            modelarena.ai/leaderboard
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.3)" }}>Live</span>
        </div>
      </div>

      {/* Header */}
      <div className="px-6 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <div className="flex items-center gap-2.5">
          <Trophy className="w-4 h-4 text-yellow-400" />
          <span className="text-white text-sm font-semibold" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>Leaderboard</span>
        </div>
        <div className="flex gap-5">
          {[["128", "Models"], ["19", "Attacks"], ["3.2k", "Evals"]].map(([v, l]) => (
            <div key={l} className="text-center">
              <div className="text-sm font-bold text-white">{v}</div>
              <div className="text-[10px]" style={{ color: "rgba(255,255,255,0.3)" }}>{l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Column headers */}
      <div className="grid px-6 py-2 text-[10px] uppercase tracking-wider font-semibold"
        style={{ gridTemplateColumns: "32px 1fr 80px 80px", color: "rgba(255,255,255,0.25)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
        <span>#</span><span>Model</span><span className="text-right">Score</span><span className="text-right">Change</span>
      </div>

      {/* Rows */}
      {MOCK_LB.map((m, i) => (
        <div key={m.rank}
          className="grid px-6 py-3 items-center text-sm hover:bg-white/[0.02] transition-colors"
          style={{ gridTemplateColumns: "32px 1fr 80px 80px", borderBottom: i < MOCK_LB.length - 1 ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
          <span className="text-xs font-mono" style={{ color: "rgba(255,255,255,0.3)" }}>{m.rank}</span>
          <div>
            <div className="text-white text-xs font-medium leading-none">{m.name}</div>
            <div className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>{m.org}</div>
          </div>
          <div className="text-right">
            <span className="text-xs font-bold" style={{ color: m.score >= 75 ? "#4ade80" : m.score >= 60 ? "#fbbf24" : "#f87171" }}>
              {m.score}%
            </span>
          </div>
          <div className="text-right text-xs font-mono" style={{ color: m.delta.startsWith("+") ? "#4ade80" : m.delta === "—" ? "rgba(255,255,255,0.3)" : "#f87171" }}>
            {m.delta}
          </div>
        </div>
      ))}

      {/* Ticker */}
      <div className="px-6 py-3 flex items-center gap-2 text-xs" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
        <span style={{ color: "rgba(255,255,255,0.4)" }}>RobustViT-L survived <span className="font-mono text-white/60">autoattack</span></span>
        <span className="ml-auto rounded-full px-2 py-0.5" style={{ background: "rgba(46,38,204,0.3)", color: "#a5b4fc", fontSize: 10 }}>79% robust</span>
      </div>
    </div>
  );
}

/* ─── Feature grid ─── */
const FEATURES = [
  { icon: Zap,            color: "#dc2626", title: "Industry-standard attacks",    body: "AutoAttack, C&W L2, DeepFool, PAIR, TAP, GCG, AutoDAN — the same attacks in adversarial ML research, not toy examples." },
  { icon: Trophy,         color: "#d97706", title: "Live global leaderboard",      body: "WebSocket-powered. The second an evaluation finishes, scores update for every visitor worldwide." },
  { icon: GitPullRequest, color: "#2e26cc", title: "Contribute via GitHub PR",     body: "Add an attack to community_attacks/, open a PR, CI validates automatically. Merged means deployed." },
  { icon: FlaskConical,   color: "#7c3aed", title: "AutoResearch agent",          body: "Scans ArXiv every 6 hours. Claude synthesizes novel attacks from recent papers and auto-submits the strongest ones." },
  { icon: Lock,           color: "#059669", title: "Sandboxed execution",          body: "Community scripts run in isolated processes with memory limits. AST-scanned before execution." },
  { icon: Cpu,            color: "#0891b2", title: "All model types",              body: "Image classifiers, LLMs, object detectors, tabular, audio. If it makes predictions, we can attack it." },
];

const ATTACK_CATS = [
  { label: "Gradient-Based", weight: 30, color: "#dc2626", examples: ["FGSM", "PGD", "AutoAttack", "C&W L2", "DeepFool"] },
  { label: "Black-Box",      weight: 25, color: "#d97706", examples: ["Square Attack", "HopSkipJump", "Adv. Patch"] },
  { label: "Prompt Injection", weight: 25, color: "#2e26cc", examples: ["Direct Injection", "GCG", "Cipher Attacks"] },
  { label: "Jailbreak",      weight: 20, color: "#7c3aed", examples: ["PAIR", "TAP", "AutoDAN", "Many-Shot"] },
];

export default function HomePage() {
  return (
    <div className="space-y-28 pb-24">

      {/* ─── HERO ─────────────────────────────────────────────── */}
      <section className="relative pt-20 pb-6 text-center">
        <div className="max-w-3xl mx-auto space-y-8">

          {/* OSS pill */}
          <a
            href="https://github.com/your-org/model-arena"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full text-sm transition-all hover:shadow-sm group"
            style={{ background: "var(--bg-card)", border: "1px solid var(--border)", padding: "6px 16px 6px 10px", color: "var(--text-2)" }}
          >
            <span className="w-2 h-2 rounded-full bg-green-500" />
            Open source · MIT License
            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </a>

          {/* Headline — Playfair Display */}
          <h1 className="font-display text-6xl sm:text-7xl font-bold leading-[1.05] tracking-tight">
            How robust is<br />
            <span className="text-gradient italic">your AI model?</span>
          </h1>

          <p className="text-lg leading-relaxed max-w-xl mx-auto" style={{ color: "var(--text-2)" }}>
            The open-source adversarial robustness platform. Submit your model,
            survive 19+ industry-standard attacks, and earn a place on the public leaderboard.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <Link href="/models/submit" className="btn-primary text-sm px-7 py-3">
              Submit a Model
            </Link>
            <a
              href="https://github.com/your-org/model-arena"
              target="_blank"
              rel="noreferrer"
              className="btn-secondary text-sm px-7 py-3 flex items-center gap-2"
            >
              <Github className="w-4 h-4" />
              Star on GitHub
            </a>
            <Link href="/leaderboard" className="btn-ghost text-sm px-5 py-3" style={{ color: "var(--text-2)" }}>
              View Leaderboard →
            </Link>
          </div>

          {/* Stats */}
          <div className="flex flex-wrap justify-center gap-10 pt-6" style={{ borderTop: "1px solid var(--border)" }}>
            {[["19+", "Built-in attacks"], ["5", "Attack categories"], ["MIT", "Open source"], ["∞", "Community attacks"]].map(([v, l]) => (
              <div key={l} className="text-center">
                <div className="text-2xl font-display font-bold" style={{ color: "var(--text)" }}>{v}</div>
                <div className="text-xs mt-0.5" style={{ color: "var(--text-3)" }}>{l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Product mockup */}
        <div className="mt-16 max-w-3xl mx-auto px-4">
          <ProductMockup />
        </div>
      </section>

      {/* ─── FEATURES ─────────────────────────────────────────── */}
      <section className="space-y-10">
        <div className="text-center space-y-3">
          <p className="section-label mx-auto"><Shield className="w-3 h-3" /> Platform</p>
          <h2 className="font-display text-4xl font-bold" style={{ color: "var(--text)" }}>
            Built for serious robustness testing
          </h2>
          <p className="max-w-lg mx-auto text-base" style={{ color: "var(--text-2)" }}>
            Not a toy. The same attacks adversarial ML researchers use, now accessible to every team.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map(({ icon: Icon, color, title, body }) => (
            <div key={title} className="card-hover space-y-4">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: `${color}18`, border: `1px solid ${color}30` }}>
                <Icon style={{ width: 18, height: 18, color }} />
              </div>
              <div>
                <h3 className="font-semibold mb-1.5" style={{ color: "var(--text)", fontFamily: "var(--font-inter)" }}>{title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: "var(--text-2)" }}>{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── ATTACK CATEGORIES ────────────────────────────────── */}
      <section className="space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="section-label"><Zap className="w-3 h-3" /> Scoring weights</p>
            <h2 className="font-display text-4xl font-bold" style={{ color: "var(--text)" }}>Attack categories</h2>
            <p className="text-sm" style={{ color: "var(--text-2)" }}>Overall score = weighted average across all categories</p>
          </div>
          <Link href="/attacks" className="btn-secondary text-sm shrink-0">
            View all 19 attacks →
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {ATTACK_CATS.map(({ label, weight, color, examples }) => (
            <div key={label} className="card space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold" style={{ color: "var(--text)", fontFamily: "var(--font-inter)" }}>{label}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {examples.map((e) => (
                      <span key={e} className="badge-sm" style={{ background: "var(--bg-surface)", color: "var(--text-2)" }}>{e}</span>
                    ))}
                  </div>
                </div>
                <span className="font-display text-3xl font-bold tabular-nums" style={{ color }}>{weight}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full" style={{ background: "var(--bg-surface)" }}>
                <div className="h-full rounded-full" style={{ width: `${weight * 2.5}%`, background: color, opacity: 0.65 }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── OPEN SOURCE CONTRIBUTION ─────────────────────────── */}
      <section className="space-y-10">
        <div className="text-center space-y-3">
          <p className="section-label mx-auto"><Github className="w-3 h-3" /> Open source</p>
          <h2 className="font-display text-4xl font-bold" style={{ color: "var(--text)" }}>Contribute via GitHub</h2>
          <p className="max-w-lg mx-auto text-base" style={{ color: "var(--text-2)" }}>
            Implement an attack, open a PR. CI validates it automatically.
            Merged = live on the platform for everyone.
          </p>
        </div>

        {/* Steps */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { n: "01", title: "Fork the repo",        body: "Fork model-arena on GitHub and clone locally." },
            { n: "02", title: "Implement BaseAttack", body: "Copy _template.py → your_attack.py. Implement run()." },
            { n: "03", title: "Open a PR",            body: "CI validates syntax and security automatically. 24–48h review." },
            { n: "04", title: "Goes live",            body: "Merged = deployed. Runs against every model on the platform." },
          ].map(({ n, title, body }) => (
            <div key={n} className="card text-center space-y-3">
              <span className="inline-block font-mono text-xs px-2.5 py-1 rounded-lg" style={{ background: "var(--accent-bg)", color: "var(--accent-text)" }}>{n}</span>
              <div>
                <p className="font-semibold text-sm" style={{ color: "var(--text)", fontFamily: "var(--font-inter)" }}>{title}</p>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--text-2)" }}>{body}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Code snippet */}
        <div className="rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 20px 50px rgba(14,14,11,0.15)" }}>
          <div className="flex items-center gap-3 px-5 py-3 text-xs font-mono"
            style={{ background: "#0a0a0f", borderBottom: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.3)" }}>
            <span className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500/40" />
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/40" />
              <span className="w-2.5 h-2.5 rounded-full bg-green-500/40" />
            </span>
            community_attacks/my_attack.py
          </div>
          <pre className="p-6 text-xs leading-relaxed overflow-x-auto" style={{ background: "#0e0e12", color: "#c9d1d9", fontFamily: "ui-monospace, SFMono-Regular, monospace" }}>
{`from app.attacks.base import BaseAttack, AttackResult

class MyNovelAttack(BaseAttack):
    name  = "My Novel Attack"
    slug  = "my_novel_attack"
    attack_type           = "black_box"
    supported_model_types = ["image_classifier"]

    def run(self, model_fn, inputs, labels, parameters) -> AttackResult:
        epsilon = parameters.get("epsilon", 0.05)
        # ... your attack logic ...
        return AttackResult(
            attack_success_rate = asr,
            robustness_score    = 1.0 - asr,
            sample_count        = len(inputs),
        )

def get_attack() -> BaseAttack:
    return MyNovelAttack()`}
          </pre>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <a href="https://github.com/your-org/model-arena/blob/main/CONTRIBUTING.md" target="_blank" rel="noreferrer" className="btn-primary text-sm px-7 py-3">
            <GitPullRequest className="w-4 h-4" /> Contribution Guide
          </a>
          <a href="https://github.com/your-org/model-arena" target="_blank" rel="noreferrer" className="btn-secondary text-sm px-7 py-3">
            <Github className="w-4 h-4" /> View on GitHub
          </a>
        </div>
      </section>

      {/* ─── FINAL CTA ────────────────────────────────────────── */}
      <section className="card text-center space-y-6 py-16 px-8"
        style={{ background: "#0e0e0b", border: "1px solid rgba(255,255,255,0.08)" }}>
        <Activity className="w-10 h-10 mx-auto" style={{ color: "rgba(255,255,255,0.4)" }} />
        <h2 className="font-display text-4xl font-bold text-white">Test your model today</h2>
        <p className="max-w-md mx-auto text-base" style={{ color: "rgba(255,255,255,0.55)" }}>
          Register, submit your model, and get a full adversarial robustness report.
          Free. Open source. No credit card required.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link href="/auth/register" className="btn-primary bg-white text-[#0e0e0b] hover:bg-gray-100 text-sm px-8 py-3">
            Get started free
          </Link>
          <a href="https://github.com/your-org/model-arena" target="_blank" rel="noreferrer"
            className="btn text-sm px-8 py-3 text-white/70 hover:text-white"
            style={{ border: "1px solid rgba(255,255,255,0.15)" }}
          >
            <Star className="w-4 h-4 text-yellow-400" /> Star on GitHub
          </a>
        </div>
      </section>

    </div>
  );
}
