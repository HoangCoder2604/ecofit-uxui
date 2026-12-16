"""Fixtures below are test-only labels, never project training data."""
import csv
import json
import subprocess
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from train import load_ratings

ROOT = Path(__file__).resolve().parent


class PipelineTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="ecofit-model-test-")
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name)
        data = json.loads((ROOT / "data/candidates.json").read_text(encoding="utf-8"))
        (self.directory / "candidates.json").write_text(json.dumps(data), encoding="utf-8")
        for split in ("train", "validation", "test"):
            with (ROOT / f"data/{split}-ratings.csv").open(encoding="utf-8-sig", newline="") as stream:
                reader = csv.DictReader(stream)
                fields, rows = reader.fieldnames, list(reader)
            # Arbitrary fixture labels exercise plumbing; they are not suitability labels.
            for i, row in enumerate(rows):
                row.update(rating_0_4=str(i % 5), reviewer="TEST FIXTURE", reviewed_at=date.today().isoformat(), label_source="human")
            self.write(split, fields, rows)

    def write(self, split, fields, rows):
        with (self.directory / f"{split}-ratings.csv").open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=fields)
            writer.writeheader()
            writer.writerows(rows)

    def modify(self, change):
        with (self.directory / "train-ratings.csv").open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.DictReader(stream)
            fields, rows = reader.fieldnames, list(reader)
        change(rows)
        self.write("train", fields, rows)

    def test_incomplete_ratings_cannot_train(self):
        self.modify(lambda rows: rows[0].update(rating_0_4=""))
        with self.assertRaisesRegex(ValueError, "Missing/invalid human rating"):
            load_ratings(self.directory)

    def test_complete_fixture_loads_without_cross_split_profile_leakage(self):
        _, splits = load_ratings(self.directory)
        self.assertEqual([len(splits[k]) for k in ("train", "validation", "test")], [432, 108, 108])
        sets = [{r["groupId"] for r, _ in pairs} for pairs in splits.values()]
        self.assertFalse(sets[0] & sets[1] or sets[0] & sets[2] or sets[1] & sets[2])

    def test_repeated_or_missing_rows_cannot_train(self):
        self.modify(lambda rows: rows.append(rows[0]))
        with self.assertRaisesRegex(ValueError, "repeated"):
            load_ratings(self.directory)

    def test_group_split_tampering_is_rejected(self):
        data = json.loads((self.directory / "candidates.json").read_text(encoding="utf-8"))
        train_group = next(g for g in data["groups"] if g["split"] == "train")
        train_group["split"] = "test"
        (self.directory / "candidates.json").write_text(json.dumps(data), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Split/group mismatch"):
            load_ratings(self.directory)

    def test_generated_labels_cannot_pass_the_human_source_guard(self):
        self.modify(lambda rows: rows[0].update(label_source="synthetic"))
        with self.assertRaisesRegex(ValueError, "Human reviewer/source"):
            load_ratings(self.directory)

    def test_fractional_labels_are_rejected(self):
        self.modify(lambda rows: rows[0].update(rating_0_4="3.5"))
        with self.assertRaisesRegex(ValueError, "Missing/invalid human rating"):
            load_ratings(self.directory)

    def test_training_export_smoke_uses_only_disposable_fixture_data(self):
        out = self.directory / "fixture-artifacts"
        result = subprocess.run([sys.executable, str(ROOT / "train.py"), "--data-dir", str(self.directory), "--output-dir", str(out)], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        report = json.loads((out / "evaluation.json").read_text())
        artifact = json.loads((out / "model.json").read_text())
        self.assertEqual(report["status"], "experimental-not-accepted")
        self.assertEqual(len(artifact["trees"]), 48)
        self.assertLessEqual(report["portableMaxAbsoluteError"], 1e-9)
        for split in ("validation", "test"):
            self.assertEqual(report["metrics"][split]["model"]["rows"], 108)
            self.assertTrue(0 <= report["metrics"][split]["model"]["ndcgAt5"] <= 1)


if __name__ == "__main__":
    unittest.main()
