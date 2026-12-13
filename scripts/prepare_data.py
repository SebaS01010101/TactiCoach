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
from datetime import datetime, timezone
import hashlib
import urllib.request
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
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    force = vars(args).pop("force")
    source = "https://database.lichess.org/lichess_db_puzzle.csv.zst"
    if not RAW.exists():
        RAW.parent.mkdir(exist_ok=True, parents=True)
        tmp = RAW.with_suffix(".part")
        urllib.request.urlretrieve(source, tmp)
        tmp.replace(RAW)
        RAW.with_suffix(".date").write_text(datetime.now(timezone.utc).isoformat())
    def digest(path: Path) -> str:
        with path.open("rb") as file:
            return hashlib.sha256(path.read_text(encoding="utf8").encode()).hexdigest() if path.suffix in {".py",".json"} else hashlib.file_digest(file, "sha256").hexdigest()

    date = RAW.with_suffix(".date")
    key = dict(source=source, sha256=digest(RAW), params=vars(args),
               pipeline=digest(Path(__file__)), features=digest(ROOT/"src/tacticoach/features.py"))
    manifest = OUT / "audit.json"
    if not force and manifest.exists():
        cached = json.loads(manifest.read_text())
        if cached["key"] == key and all((OUT/name).exists() and digest(OUT/name)==sha
                                        for name, sha in cached["files"].items()):
            print("Copia procesada verificada")
            return
    nulls = pd.Series(0, index=COLUMNS, dtype="int64")
    ids = []
    invalid = 0
    total = 0
    kept = []
    theme_counts: dict[str, int] = {}
    ratings = []
    for chunk in pd.read_csv(RAW, usecols=COLUMNS, dtype={"PuzzleId":"str"}, chunksize=250_000):
        total += len(chunk)
        ids.append(chunk.PuzzleId)
        nulls += chunk.isna().sum()
        consistent = (chunk.Popularity.between(-100,100) & (chunk.Rating > 0)
                      & (chunk.RatingDeviation >= 0) & (chunk.NbPlays >= 0)
                      & chunk[["PuzzleId","Moves","FEN"]].notna().all(axis=1))
        invalid += int((~consistent).sum())
        ratings.append(chunk["Rating"])
        for themes in chunk["Themes"].fillna(""):
            for theme in themes.split():
                theme_counts[theme] = theme_counts.get(theme, 0) + 1
        mask = (
            (chunk["NbPlays"] >= args.min_plays)
            & (chunk["RatingDeviation"] <= args.max_rating_deviation)
            & (chunk["Popularity"] >= args.min_popularity)
        )
        kept.append(chunk[mask & consistent])
        print(f"leídos {total:,}", end="\r", flush=True)

    duplicates = int(pd.concat(ids).duplicated().sum())
    if duplicates:
        raise ValueError(f"{duplicates} identificadores repetidos, revisar fuente")
    del ids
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

    files = {name: digest(OUT/name) for name in
             ("features.parquet", "puzzles_sample.parquet", "population_summary.json")}
    manifest.write_text(json.dumps(dict(key=key, downloaded=date.read_text() if date.exists() else None, files=files, missing=nulls.to_dict(),
        invalid=invalid, duplicate_ids=duplicates), indent=2) + "\n")


if __name__ == "__main__":
    main()
