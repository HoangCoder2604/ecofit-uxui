"""Human-labelled food ranker. No auto-label generation; fails closed on incomplete ratings."""
import argparse
import csv
import hashlib
import json
import math
import platform
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def load_ratings(directory):
    data = json.loads((directory / "candidates.json").read_text(encoding="utf-8"))
    if data.get("schemaVersion") != 1 or len(set(data["featureNames"])) != 9:
        raise ValueError("Unsupported dataset schema")
    groups = {g["groupId"]: g["split"] for g in data["groups"]}
    if len(groups) != len(data["groups"]):
        raise ValueError("Duplicate profile group")
    rows = {r["rowId"]: r for r in data["rows"]}
    if len(rows) != len(data["rows"]):
        raise ValueError("Duplicate candidate row")
    seen, datasets, scenario_splits = set(), {}, {}
    for split in ("train", "validation", "test"):
        pairs = []
        with (directory / f"{split}-ratings.csv").open(encoding="utf-8-sig", newline="") as stream:
            for item in csv.DictReader(stream):
                key = item["row_id"]
                if key not in rows or key in seen:
                    raise ValueError(f"Unknown or repeated row: {key}")
                seen.add(key)
                row = rows[key]
                if row["split"] != split or item["split"] != split or groups.get(row["groupId"]) != split or item["scenario_id"] != row["scenarioId"]:
                    raise ValueError(f"Split/group mismatch: {key}")
                previous = scenario_splits.setdefault(row["scenarioId"], split)
                if previous != split:
                    raise ValueError("Scenario leakage across splits")
                if item["rating_0_4"] not in ("0", "1", "2", "3", "4"):
                    raise ValueError(f"Missing/invalid human rating: {key}")
                if not item["reviewer"].strip() or item["label_source"].strip() != "human":
                    raise ValueError(f"Human reviewer/source required: {key}")
                try:
                    stamp = date.fromisoformat(item["reviewed_at"])
                    if stamp.isoformat() != item["reviewed_at"] or stamp > date.today():
                        raise ValueError()
                except ValueError as exc:
                    raise ValueError(f"Invalid review date: {key}") from exc
                if len(row["features"]) != 9 or not all(isinstance(x, (int, float)) and math.isfinite(x) for x in row["features"]):
                    raise ValueError(f"Invalid features: {key}")
                pairs.append((row, int(item["rating_0_4"])))
        expected = {r["rowId"] for r in data["rows"] if r["split"] == split}
        if {r["rowId"] for r, _ in pairs} != expected:
            raise ValueError(f"Missing rows in {split}")
        minimum = 12 if split == "train" else 4
        if len({r["groupId"] for r, _ in pairs}) < minimum:
            raise ValueError(f"Insufficient profile groups in {split}")
        if len({y for _, y in pairs}) < 2:
            raise ValueError(f"Constant labels cannot evaluate ranking: {split}")
        datasets[split] = pairs
    if seen != set(rows):
        raise ValueError("Incomplete dataset")
    return data, datasets


def metrics(pairs, predictions):
    from sklearn.metrics import mean_absolute_error, ndcg_score
    from collections import defaultdict
    by_scenario = defaultdict(list)
    for (row, label), prediction in zip(pairs, predictions):
        by_scenario[row["scenarioId"]].append((label, float(prediction)))
    scores = [float(ndcg_score([[x[0] for x in items]], [[x[1] for x in items]], k=5)) for items in by_scenario.values()]
    return {"mae": float(mean_absolute_error([y for _, y in pairs], predictions)),
            "ndcgAt5": sum(scores) / len(scores), "scenarios": len(scores), "rows": len(pairs)}


def baseline(pairs):
    # Single-food proxy, not the production whole-day planner; lower mismatch is better.
    result = []
    for row, _ in pairs:
        e, p, c, f, cost, economy, *_ = row["features"]
        energy, macro = abs(e - 1), (abs(p - 1) + abs(c - 1) + abs(f - 1)) / 3
        penalty = (.25 if economy else .5) * energy + (.15 if economy else .3) * macro + (.55 if economy else .15) * cost
        result.append(4 / (1 + penalty))
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data-dir", type=Path, default=ROOT / "data")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "artifacts")
    parser.add_argument("--validate-only", action="store_true")
    args = parser.parse_args()
    try:
        data, splits = load_ratings(args.data_dir)
    except (ValueError, KeyError, OSError) as exc:
        print(json.dumps({"status": "blocked", "trainedModel": False, "reason": str(exc)}, ensure_ascii=False))
        return 2
    if args.validate_only:
        print(json.dumps({"status": "ready-for-training", "trainedModel": False, "rows": {k: len(v) for k, v in splits.items()}}))
        return 0
    import sklearn
    from sklearn.ensemble import RandomForestRegressor
    train = splits["train"]
    model = RandomForestRegressor(n_estimators=48, max_depth=6, min_samples_leaf=3, random_state=42, n_jobs=1)
    model.fit([r["features"] for r, _ in train], [y for _, y in train])
    report = {"status": "experimental-not-accepted", "trainedModel": True,
              "algorithm": "RandomForestRegressor", "seed": 42, "python": platform.python_version(), "sklearn": sklearn.__version__,
              "datasetVersion": data["datasetVersion"], "catalogVersion": data["catalogVersion"], "catalogHash": data["catalogHash"],
              "inputs": {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(args.data_dir.glob("*")) if p.is_file()},
              "limitations": ["Synthetic contexts, human-labelled suitability; not learned user behaviour or medical advice.",
                              "Small held-out scenario evaluation; production whole-day planner comparison and integration remain required.",
                              "No automatic quality approval or activation. Do not tune on held-out test results."], "metrics": {}}
    for name in ("validation", "test"):
        pairs = splits[name]
        predictions = model.predict([r["features"] for r, _ in pairs])
        report["metrics"][name] = {"model": metrics(pairs, predictions), "singleFoodProxyBaseline": metrics(pairs, baseline(pairs))}
    forest = []
    for estimator in model.estimators_:
        tree = estimator.tree_
        forest.append({"left": tree.children_left.tolist(), "right": tree.children_right.tolist(),
                       "feature": tree.feature.tolist(), "threshold": tree.threshold.tolist(),
                       "value": tree.value[:, 0, 0].tolist()})
    artifact = {"schemaVersion": 1, "modelVersion": "meal-ranker-v1", "featureNames": data["featureNames"],
                "catalogVersion": data["catalogVersion"], "catalogHash": data["catalogHash"], "trees": forest}
    # Verify portable JSON evaluation against sklearn before writing any model artifact.
    def portable(features):
        values = []
        import numpy as np
        vector = np.asarray(features, dtype=np.float32)
        for tree in forest:
            index = 0
            while tree["left"][index] != -1:
                index = tree["left"][index] if vector[tree["feature"][index]] <= tree["threshold"][index] else tree["right"][index]
            values.append(tree["value"][index])
        return sum(values) / len(values)
    all_rows = [r for pairs in splits.values() for r, _ in pairs]
    original = model.predict([r["features"] for r in all_rows])
    error = max(abs(float(p) - portable(r["features"])) for r, p in zip(all_rows, original))
    if error > 1e-9:
        raise ValueError("Portable model parity failed")
    report["portableMaxAbsoluteError"] = error
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "model.json").write_text(json.dumps(artifact, allow_nan=False) + "\n", encoding="utf-8")
    (args.output_dir / "evaluation.json").write_text(json.dumps(report, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
