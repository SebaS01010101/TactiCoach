import json
from pathlib import Path
import unittest

import chess
import pandas as pd
from tacticoach.features import puzzle_features
from tacticoach.experiment import load, assign


class PipelineTests(unittest.TestCase):
    def test_reject_illegal_reply(self):
        with self.assertRaises(ValueError):
            puzzle_features(chess.STARTING_FEN, "e2e4 e7e4")

    def test_all_assignments_and_lines(self):
        data = assign(load())
        expected = pd.read_csv("reports/assignments.csv", index_col=0)
        pd.testing.assert_series_equal(data.cluster, expected.cluster, check_dtype=False)
        bundle = json.loads(Path("frontend/public/catalog.json").read_text(encoding="utf8"))
        self.assertEqual(len({p["id"] for p in bundle["puzzles"]}), 3000)
        for c in bundle["clusters"]:
            group = data[data.cluster == c["id"]]
            self.assertEqual(len(group), c["count"])
            self.assertEqual(set(group.nsmallest(5, "distance").index),
                             {p["id"] for p in bundle["puzzles"]
                              if p["cluster"] == c["id"] and p["representative"]})
        for puzzle in bundle["puzzles"]:
            row = data.loc[puzzle["id"]]
            self.assertEqual(row.cluster, puzzle["cluster"])
            self.assertEqual(row.Rating, puzzle["rating"])
            board = chess.Board(row.FEN)
            previous, *line = row.Moves.split()
            board.push_uci(previous)
            self.assertEqual(board.fen(), puzzle["fen"])
            self.assertEqual(line, puzzle["moves"])
            for move in line:
                board.push_uci(move)

    def test_notebooks(self):
        for name in ["01_eda", "02_feature_engineering", "03_clustering_experiments",
                     "04_cluster_analysis"]:
            cells = json.loads(Path(f"notebooks/{name}.ipynb").read_text(encoding="utf8"))["cells"]
            code = [c for c in cells if c["cell_type"] == "code" and c["source"]]
            self.assertTrue(code and any(c["outputs"] for c in code))
            for c in code:
                self.assertIsNotNone(c["execution_count"])
                self.assertFalse(any(o["output_type"] == "error" for o in c["outputs"]))
