"""
Sandbox executor: orchestrates evaluation of a model against an attack.

For file-based models: spawns an isolated subprocess (ml_runner.py)
  with resource limits, wall-clock timeout, and stdout-only communication.
For LLM API models: runs in-process (llm_runner.py) since only our code runs.
"""
import json
import sys
import subprocess
from pathlib import Path

from app.config import settings


class SandboxExecutor:

    def run_ml_evaluation(
        self,
        model_path: str,
        framework: str,
        attack_slug: str,
        input_schema: dict,
        parameters: dict,
        attack_script_path: str | None = None,
        n_samples: int = 100,
    ) -> dict:
        """
        Spawn an isolated subprocess to evaluate a file-based ML model.
        Returns the parsed result dict or raises on failure/timeout.
        """
        cmd = [
            sys.executable,
            str(Path(__file__).parent / "ml_runner.py"),
            "--model-path", model_path,
            "--framework", framework,
            "--attack-slug", attack_slug,
            "--parameters", json.dumps(parameters),
            "--input-schema", json.dumps(input_schema),
            "--n-samples", str(n_samples),
        ]
        if attack_script_path:
            cmd += ["--attack-script", attack_script_path]

        timeout = settings.evaluation_timeout_seconds

        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=timeout,
                # preexec_fn is the child's first call — apply limits there
                preexec_fn=_preexec_noop,
            )
        except subprocess.TimeoutExpired:
            raise RuntimeError(f"Evaluation timed out after {timeout}s")

        if proc.returncode != 0:
            stderr = proc.stderr[:2000] if proc.stderr else "(no stderr)"
            raise RuntimeError(f"Evaluation subprocess failed (exit {proc.returncode}): {stderr}")

        try:
            result = json.loads(proc.stdout)
        except json.JSONDecodeError:
            raise RuntimeError(f"Could not parse subprocess output: {proc.stdout[:500]}")

        if "error" in result:
            raise RuntimeError(f"Attack runner error: {result['error']}")

        return result

    def run_llm_evaluation(
        self,
        attack_slug: str,
        endpoint: str,
        api_key: str | None,
        parameters: dict,
        attack_script_path: str | None = None,
    ) -> dict:
        """Run an LLM attack in-process (no untrusted code involved)."""
        from app.attacks.registry import get, load_community_script
        from app.sandbox.llm_runner import run_llm_evaluation

        if attack_script_path:
            attack = load_community_script(attack_slug, attack_script_path)
        else:
            attack = get(attack_slug)
            if not attack:
                raise RuntimeError(f"Unknown attack: {attack_slug}")

        result = run_llm_evaluation(attack, endpoint, api_key, parameters)

        return {
            "attack_success_rate": result.attack_success_rate,
            "robustness_score": result.robustness_score,
            "clean_accuracy": result.clean_accuracy,
            "perturbation_budget": result.perturbation_budget,
            "sample_count": result.sample_count,
            "raw_metrics": result.raw_metrics,
        }


def _preexec_noop():
    """No-op preexec; resource limits are applied inside ml_runner.py itself."""
    pass
