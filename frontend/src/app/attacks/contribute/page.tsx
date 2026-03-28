"use client";
import Link from "next/link";
import {
  Github, GitPullRequest, CheckCircle, Zap, Shield,
  FileCode, ArrowRight, ExternalLink, Copy, Check
} from "lucide-react";
import { useState } from "react";

const STEPS = [
  {
    icon: Github,
    title: "Fork the repository",
    body: "Fork model-arena on GitHub, then clone your fork locally.",
    code: "git clone https://github.com/YOUR-USERNAME/model-arena.git",
  },
  {
    icon: FileCode,
    title: "Create your attack file",
    body: "Add a .py file in community_attacks/. Use the template below as your starting point.",
    code: "cp community_attacks/_template.py community_attacks/my_attack.py",
  },
  {
    icon: Zap,
    title: "Implement the interface",
    body: "Implement the run() method on BaseAttack. See the template for the full API.",
    code: null,
  },
  {
    icon: CheckCircle,
    title: "Test it locally",
    body: "Run the validator script to catch issues before you open a PR.",
    code: "python -m app.attacks.validator community_attacks/my_attack.py",
  },
  {
    icon: GitPullRequest,
    title: "Open a Pull Request",
    body: "Push to your fork and open a PR. CI validates automatically. A maintainer will review within 48 hours.",
    code: "gh pr create --title 'feat: add my novel attack'",
  },
];

const TEMPLATE_CODE = `from app.attacks.base import BaseAttack, AttackResult
from typing import Any, Callable

class MyNovelAttack(BaseAttack):
    """
    Brief description of what the attack does.

    Reference: Author et al., "Paper Title", Conference Year
    https://arxiv.org/abs/xxxx.xxxxx
    """
    name = "My Novel Attack"
    slug = "my_novel_attack"          # unique, lowercase, underscores only
    attack_type = "black_box"         # gradient_based | black_box | prompt_injection | jailbreak | other
    supported_model_types = ["image_classifier"]  # image_classifier | llm_api | object_detector | other

    def run(
        self,
        model_fn: Callable[[Any], Any],
        inputs: Any,
        labels: Any,
        parameters: dict,
    ) -> AttackResult:
        """Execute the attack and return results."""
        epsilon = parameters.get("epsilon", 0.05)

        # --- Your attack logic here ---
        # For ML models: model_fn(batch_tensor) -> logits tensor
        # For LLMs:      model_fn(prompt_str)   -> response_str

        successful = 0
        total = len(inputs)

        # ... attack implementation ...

        asr = successful / total if total > 0 else 0.0
        return AttackResult(
            attack_success_rate=asr,
            robustness_score=1.0 - asr,
            sample_count=total,
            raw_metrics={"epsilon": epsilon},
        )


def get_attack() -> BaseAttack:
    """Required: factory function that returns your attack instance."""
    return MyNovelAttack()`;

const RULES = [
  { ok: true,  text: "Must implement BaseAttack and expose get_attack()" },
  { ok: true,  text: "run() must return an AttackResult" },
  { ok: true,  text: "Max file size: 5 MB" },
  { ok: false, text: "No imports of os, subprocess, socket, sys, ctypes" },
  { ok: false, text: "No eval(), exec(), or __import__()" },
  { ok: false, text: "No network calls inside run()" },
];

function CopyButton({ text, dark }: { text: string; dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={copy}
      className="p-1.5 rounded transition-colors"
      style={dark
        ? { color: copied ? "#4ade80" : "#6b7280" }
        : { color: copied ? "#16a34a" : "var(--text-3)" }
      }
      onMouseOver={(e) => (e.currentTarget.style.background = dark ? "rgba(255,255,255,0.08)" : "var(--bg-surface)")}
      onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
    >
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

export default function ContributeAttackPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-12">

      {/* Header */}
      <div className="space-y-4">
        <p className="section-label"><GitPullRequest className="w-3 h-3" /> Open Source</p>
        <h1 className="text-4xl font-display font-bold" style={{ color: "var(--text)" }}>Contribute an Attack</h1>
        <p className="leading-relaxed" style={{ color: "var(--text-2)" }}>
          Model Arena is open source. Attacks are contributed via GitHub Pull Requests —
          the same workflow used by any major open-source project. Your attack is reviewed,
          sandboxed, and once merged it runs against <em style={{ color: "var(--text)" }}>every model</em> on the platform.
        </p>
        <div className="flex gap-3 pt-1">
          <a
            href="https://github.com/your-org/model-arena"
            target="_blank"
            rel="noreferrer"
            className="btn-primary text-sm"
          >
            <Github className="w-4 h-4" /> Open model-arena on GitHub
          </a>
          <a
            href="https://github.com/your-org/model-arena/blob/main/CONTRIBUTING.md"
            target="_blank"
            rel="noreferrer"
            className="btn-secondary text-sm"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Full contributing guide
          </a>
        </div>
      </div>

      {/* Steps */}
      <div className="space-y-4">
        <h2 className="text-lg font-display font-semibold" style={{ color: "var(--text)" }}>How it works</h2>
        <div className="space-y-3">
          {STEPS.map(({ icon: Icon, title, body, code }, i) => (
            <div key={title} className="flex gap-4">
              <div className="flex flex-col items-center">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }}
                >
                  <span className="text-xs font-mono" style={{ color: "var(--text-3)" }}>{String(i + 1).padStart(2, "0")}</span>
                </div>
                {i < STEPS.length - 1 && <div className="w-px flex-1 my-2" style={{ background: "var(--border)" }} />}
              </div>
              <div className="flex-1 pb-6 space-y-2">
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4" style={{ color: "var(--accent)" }} />
                  <p className="font-semibold text-sm" style={{ color: "var(--text)" }}>{title}</p>
                </div>
                <p className="text-sm leading-relaxed" style={{ color: "var(--text-2)" }}>{body}</p>
                {code && (
                  <div
                    className="flex items-center gap-2 rounded-lg px-3 py-2 mt-1"
                    style={{ background: "#0e0e0b", border: "1px solid #2a2a24" }}
                  >
                    <code className="text-xs text-green-400 font-mono flex-1 overflow-x-auto">{code}</code>
                    <CopyButton text={code} dark />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Rules */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4" style={{ color: "var(--accent)" }} />
          <h2 className="text-sm font-semibold" style={{ color: "var(--text)" }}>Script requirements</h2>
        </div>
        <ul className="space-y-2">
          {RULES.map(({ ok, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm">
              <span
                className="w-4 h-4 shrink-0 rounded-full flex items-center justify-center"
                style={{
                  background: ok ? "rgba(34,197,94,0.1)" : "rgba(220,38,38,0.08)",
                  color: ok ? "#15803d" : "#dc2626",
                }}
              >
                {ok
                  ? <CheckCircle className="w-2.5 h-2.5" />
                  : <span className="text-[10px] leading-none font-bold">✕</span>
                }
              </span>
              <span style={{ color: ok ? "var(--text)" : "var(--text-2)" }}>{text}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs pt-1" style={{ color: "var(--text-3)" }}>
          Scripts are statically analyzed via AST before execution. Violations are rejected automatically by CI.
        </p>
      </div>

      {/* Template */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-semibold" style={{ color: "var(--text)" }}>Attack template</h2>
          <a
            href="https://github.com/your-org/model-arena/blob/main/community_attacks/_template.py"
            target="_blank"
            rel="noreferrer"
            className="text-xs flex items-center gap-1 transition-colors"
            style={{ color: "var(--accent)" }}
          >
            View on GitHub <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <div className="rounded-xl overflow-hidden" style={{ border: "1px solid #2a2a24" }}>
          <div
            className="flex items-center justify-between px-4 py-2.5"
            style={{ background: "#161614", borderBottom: "1px solid #2a2a24" }}
          >
            <span className="text-xs font-mono" style={{ color: "#6b7280" }}>community_attacks/_template.py</span>
            <CopyButton text={TEMPLATE_CODE} dark />
          </div>
          <pre className="p-5 text-xs font-mono leading-relaxed overflow-x-auto" style={{ background: "#0e0e0b", color: "#d4d4d0" }}>
            <code>{TEMPLATE_CODE}</code>
          </pre>
        </div>
      </div>

      {/* Final CTA */}
      <div
        className="text-center space-y-4 py-8 rounded-2xl"
        style={{ background: "var(--accent-bg)", border: "1px solid rgba(46,38,204,0.2)" }}
      >
        <p className="font-semibold" style={{ color: "var(--text)" }}>Ready to contribute?</p>
        <p className="text-sm max-w-sm mx-auto" style={{ color: "var(--text-2)" }}>
          Open the repo, fork it, and submit your PR. We review contributions within 48 hours.
        </p>
        <a
          href="https://github.com/your-org/model-arena/fork"
          target="_blank"
          rel="noreferrer"
          className="btn-primary text-sm inline-flex"
        >
          <Github className="w-4 h-4" /> Fork model-arena <ArrowRight className="w-3.5 h-3.5" />
        </a>
      </div>

    </div>
  );
}
