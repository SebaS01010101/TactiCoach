"""Filtra la base de puzzles de Lichess, extrae una muestra y calcula variables.

Uso (desde la raíz del proyecto):

    python scripts/prepare_data.py --sample-size 50000 --seed 42

Entradas:  data/raw/lichess_db_puzzle.csv.zst (sin modificar)
Salidas:   data/processed/puzzles_sample.parquet
           data/processed/features.parquet
           data/processed/population_summary.json
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from tacticoach.features import build_features  # noqa: E402

RAW = ROOT / "data" / "raw" / "lichess_db_puzzle.csv.zst"
OUT = ROOT / "data" / "processed"
COLUMNS = [
    "PuzzleId", "FEN", "Moves", "Rating", "RatingDeviation",
    "Popularity", "NbPlays", "Themes", "GameUrl", "OpeningTags",
]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sample-size", type=int, default=50_000)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--min-plays", type=int, default=1_000)
    parser.add_argument("--max-rating-deviation", type=int, default=90)
    parser.add_argument("--min-popularity", type=int, default=80)
    args = parser.parse_args()

    total = 0
    kept = []
    theme_counts: dict[str, int] = {}
    ratings = []
    for chunk in pd.read_csv(RAW, usecols=COLUMNS, chunksize=250_000):
        total += len(chunk)
        ratings.append(chunk["Rating"])
        for themes in chunk["Themes"].fillna(""):
            for theme in themes.split():
                theme_counts[theme] = theme_counts.get(theme, 0) + 1
        mask = (
            (chunk["NbPlays"] >= args.min_plays)
            & (chunk["RatingDeviation"] <= args.max_rating_deviation)
            & (chunk["Popularity"] >= args.min_popularity)
        )
        kept.append(chunk[mask])
        print(f"leídos {total:,}", end="\r", flush=True)

    filtered = pd.concat(kept, ignore_index=True)
    sample = filtered.sample(n=args.sample_size, random_state=args.seed)
    sample = sample.sort_values("PuzzleId").reset_index(drop=True)
    print(f"\ntotal {total:,} | filtrados {len(filtered):,} | muestra {len(sample):,}")

    features = build_features(sample)

    OUT.mkdir(parents=True, exist_ok=True)
    sample.to_parquet(OUT / "puzzles_sample.parquet", index=False)
    features.to_parquet(OUT / "features.parquet")

    all_ratings = pd.concat(ratings)
    summary = {
        "params": vars(args),
        "total_puzzles": total,
        "filtered_puzzles": len(filtered),
        "sample_size": len(sample),
        "rating_population": all_ratings.describe().to_dict(),
        "rating_filtered": filtered["Rating"].describe().to_dict(),
        "theme_counts": dict(sorted(theme_counts.items(), key=lambda kv: -kv[1])),
    }
    (OUT / "population_summary.json").write_text(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
