"""Comparación inductiva y exportación portable de centroides de TactiCoach."""
from __future__ import annotations

from itertools import combinations, product
import json
from pathlib import Path
from time import perf_counter

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans, MiniBatchKMeans
from sklearn.metrics import (adjusted_rand_score, calinski_harabasz_score,
                             davies_bouldin_score, silhouette_score)
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

ROOT = Path(__file__).resolve().parents[2]
REPORTS = ROOT / 'reports'
MODEL = ROOT / 'models' / 'centroids.json'
POS = ['n_pieces', 'start_balance', 'mobility']
TAC = ['solution_moves', 'frac_checks', 'frac_captures', 'material_gain', 'sacrifice_depth']
VIEWS = {'posición': POS, 'táctica': TAC, 'mixta': POS + TAC}
SEEDS = (42, 73, 101)


def load() -> pd.DataFrame:
    folder = ROOT / 'data' / 'processed'
    sample = pd.read_parquet(folder / 'puzzles_sample.parquet').set_index('PuzzleId')
    features = pd.read_parquet(folder / 'features.parquet')
    assert set(sample.index) == set(features.index)
    return sample.join(features, validate='1:1').sort_index()


def fit(method: str, k: int, seed: int, x: np.ndarray):
    params = dict(n_clusters=k, n_init=5, random_state=seed)
    estimator = (KMeans(**params) if method == 'KMeans'
                 else MiniBatchKMeans(batch_size=1024, **params))
    return estimator.fit(x)


def explained(x: np.ndarray, labels: np.ndarray) -> np.ndarray:
    """Razón de correlación al cuadrado, una por variable."""
    means = np.stack([x[labels == i].mean(axis=0) for i in np.unique(labels)])
    return means[np.searchsorted(np.unique(labels), labels)].var(axis=0) / x.var(axis=0)


def eligible(table: pd.DataFrame) -> pd.Series:
    return ((table.min_share >= .05) & (table.ari >= .8) &
            (table.eta_pos >= .10) & (table.eta_tac >= .10) &
            (table.eta_rating < .40))


@threadpool_limits.wrap(limits=1)
def run() -> pd.DataFrame:
    data = load()
    train, validation = np.split(np.random.default_rng(17).permutation(len(data)),
                                 [int(len(data) * .8)])
    columns = POS + TAC + ['Rating']
    scaler = StandardScaler().fit(data.iloc[train][columns])
    matrix = scaler.transform(data[columns])
    reference = matrix[validation]
    rows = []
    for view, rating, k, method in product(VIEWS, [False, True], [3, 4, 5],
                                          ['KMeans', 'MiniBatch']):
        fields = VIEWS[view] + (['Rating'] if rating else [])
        x = np.ascontiguousarray(matrix[:, [columns.index(c) for c in fields]])
        a, b = x[train], x[validation]
        assignments, metrics = [], []
        for seed in SEEDS:
            start = perf_counter()
            labels = fit(method, k, seed, a).predict(b)
            elapsed = perf_counter() - start
            assignments.append(labels)
            sizes = np.bincount(labels, minlength=k)
            assert sizes.min() > 0 and len(np.unique(labels[:2000])) == k
            eta = explained(reference, labels)
            metrics.append(dict(view=view, rating=rating, k=k, method=method, seed=seed,
                                sizes='|'.join(map(str, sizes)), min_share=sizes.min()/len(b),
                                seconds=elapsed, eta_pos=eta[:3].mean(), eta_tac=eta[3:-1].mean(),
                                eta_rating=eta[-1], db=davies_bouldin_score(b, labels),
                                ch=calinski_harabasz_score(b, labels),
                                silhouette=silhouette_score(b[:2000], labels[:2000]),
                                common=silhouette_score(reference[:2000, :-1], labels[:2000])))
        ari = np.mean([adjusted_rand_score(i, j) for i, j in combinations(assignments, 2)])
        rows.extend(dict(r, ari=ari) for r in metrics)
    records = pd.DataFrame(rows)
    REPORTS.mkdir(exist_ok=True)
    records.to_csv(REPORTS / 'runs.csv', index=False)
    keys = ['view', 'rating', 'k', 'method']
    groups = records.groupby(keys)
    results = groups.mean(numeric_only=True).drop(columns='seed')
    results['min_share'] = groups.min_share.min()
    results['common_sd'] = groups.common.std()
    results['eligible'] = eligible(results)
    results = results.reset_index().sort_values(['eligible', 'common', 'ari'], ascending=False)
    results.to_csv(REPORTS / 'comparison.csv', index=False)
    best = results.iloc[0]
    assert best.eligible
    fields = VIEWS[best['view']] + (['Rating'] if best.rating else [])
    scaler = StandardScaler().fit(data[fields])
    final = fit(best.method, int(best.k), SEEDS[0], scaler.transform(data[fields]))
    model = dict(fields=fields, method=best.method, seed=SEEDS[0],
                 mean=scaler.mean_.tolist(), scale=scaler.scale_.tolist(),
                 centers=final.cluster_centers_.tolist())
    MODEL.parent.mkdir(exist_ok=True)
    MODEL.write_text(json.dumps(model, indent=2), encoding='utf8')
    return results


def assign(data: pd.DataFrame) -> pd.DataFrame:
    model = json.loads(MODEL.read_text(encoding='utf8'))
    x = (data[model['fields']].to_numpy() - model['mean']) / model['scale']
    distances = np.linalg.norm(x[:, None, :] - model['centers'], axis=2)
    nearest = np.sort(distances, axis=1)
    return data.assign(cluster=distances.argmin(axis=1), distance=nearest[:, 0],
                       margin=nearest[:, 1] - nearest[:, 0])


if __name__ == '__main__':
    print(run().head(8).to_string(index=False))
    print(assign(load()).groupby('cluster')[POS + TAC + ['Rating', 'ends_in_mate']].mean().T)
