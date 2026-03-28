"""
ML model evaluation runner.
This script is executed as a subprocess by the sandbox executor.
It loads the model artifact, runs the attack, and writes results to stdout as JSON.

Usage:
    python ml_runner.py --model-path <path> --framework <fw> \
                        --attack-slug <slug> --attack-script <path_or_none> \
                        --parameters <json> --input-schema <json>
"""
import argparse
import json
import sys

# Apply resource limits before importing heavy deps
from app.sandbox.resource_limits import apply_limits
apply_limits()

import numpy as np
import torch


def load_model(path: str, framework: str):
    if framework == "pytorch":
        model = torch.load(path, map_location="cpu", weights_only=False)
        model.eval()
        return lambda x: model(x)
    elif framework == "sklearn":
        import joblib
        clf = joblib.load(path)
        return lambda x: torch.tensor(clf.predict_proba(x.numpy()), dtype=torch.float32)
    elif framework == "onnx":
        import onnxruntime as ort
        sess = ort.InferenceSession(path, providers=["CPUExecutionProvider"])
        input_name = sess.get_inputs()[0].name
        return lambda x: torch.tensor(sess.run(None, {input_name: x.numpy()})[0])
    else:
        raise ValueError(f"Unsupported framework: {framework}")


def get_test_data(input_schema: dict, n_samples: int = 100):
    """Generate synthetic test data based on the input schema."""
    model_input_type = input_schema.get("type", "image")
    if model_input_type == "image":
        shape = input_schema.get("shape", [3, 32, 32])
        num_classes = input_schema.get("num_classes", 10)
        inputs = torch.rand(n_samples, *shape)
        labels = torch.randint(0, num_classes, (n_samples,))
    elif model_input_type == "tabular":
        n_features = input_schema.get("n_features", 20)
        num_classes = input_schema.get("num_classes", 2)
        inputs = torch.rand(n_samples, n_features)
        labels = torch.randint(0, num_classes, (n_samples,))
    else:
        raise ValueError(f"Unsupported input type: {model_input_type}")
    return inputs, labels


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model-path", required=True)
    parser.add_argument("--framework", required=True)
    parser.add_argument("--attack-slug", required=True)
    parser.add_argument("--attack-script", default=None)
    parser.add_argument("--parameters", default="{}")
    parser.add_argument("--input-schema", default="{}")
    parser.add_argument("--n-samples", type=int, default=100)
    args = parser.parse_args()

    parameters = json.loads(args.parameters)
    input_schema = json.loads(args.input_schema)

    model_fn = load_model(args.model_path, args.framework)
    inputs, labels = get_test_data(input_schema, args.n_samples)

    if args.attack_script:
        from app.attacks.registry import load_community_script
        attack = load_community_script(args.attack_slug, args.attack_script)
    else:
        from app.attacks.registry import get
        attack = get(args.attack_slug)
        if not attack:
            print(json.dumps({"error": f"Unknown attack: {args.attack_slug}"}))
            sys.exit(1)

    result = attack.run(model_fn, inputs, labels, parameters)

    output = {
        "attack_success_rate": result.attack_success_rate,
        "robustness_score": result.robustness_score,
        "clean_accuracy": result.clean_accuracy,
        "perturbation_budget": result.perturbation_budget,
        "sample_count": result.sample_count,
        "raw_metrics": result.raw_metrics,
    }
    print(json.dumps(output))


if __name__ == "__main__":
    main()
