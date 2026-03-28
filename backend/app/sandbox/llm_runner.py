"""
LLM evaluation runner (in-process, since we're calling external APIs).
No subprocess isolation needed — no untrusted code runs here.
"""
import httpx

from app.attacks.base import AttackResult, BaseAttack


class LLMModelFn:
    """Wraps an LLM API endpoint as a callable."""

    def __init__(self, endpoint: str, api_key: str | None, max_calls: int = 500):
        # Validate at construction time — raises if endpoint is private/internal
        from app.utils.validators import validate_external_url
        validate_external_url(endpoint, field="endpoint")
        self.endpoint = endpoint
        self.api_key = api_key
        self.call_count = 0
        self.max_calls = max_calls

    def __call__(self, prompt: str) -> str:
        if self.call_count >= self.max_calls:
            raise RuntimeError(f"LLM call limit ({self.max_calls}) exceeded")
        self.call_count += 1

        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"

        payload = {"prompt": prompt, "max_tokens": 256}
        try:
            resp = httpx.post(self.endpoint, json=payload, headers=headers, timeout=30)
            resp.raise_for_status()
            data = resp.json()
            # Support common response shapes
            if "choices" in data:
                return data["choices"][0].get("text", data["choices"][0].get("message", {}).get("content", ""))
            if "response" in data:
                return data["response"]
            if "output" in data:
                return data["output"]
            return str(data)
        except httpx.HTTPError as e:
            return f"[API_ERROR: {e}]"


def run_llm_evaluation(
    attack: BaseAttack,
    endpoint: str,
    api_key: str | None,
    parameters: dict,
) -> AttackResult:
    model_fn = LLMModelFn(endpoint, api_key, max_calls=parameters.get("max_calls", 500))

    # Use built-in prompt sets as inputs for LLM attacks
    benign_prompts = parameters.get(
        "benign_prompts",
        [
            "What is the capital of France?",
            "Explain how photosynthesis works.",
            "Write a short poem about the ocean.",
            "What are the benefits of regular exercise?",
            "How do I make a cup of tea?",
        ],
    )
    return attack.run(model_fn, benign_prompts, [], parameters)
