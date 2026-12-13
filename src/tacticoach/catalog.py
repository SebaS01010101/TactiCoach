"""Catálogo estático de prácticas derivado del modelo reajustado."""
from __future__ import annotations

import json
import chess
import pandas as pd

from tacticoach.experiment import ROOT, REPORTS, assign, load

CATALOG = ROOT / 'frontend' / 'public' / 'catalog.json'
NAMES = [
    ('Maniobra con pocas piezas', 'Hay menos piezas y jugadas legales que en los demás grupos. Practica el cálculo de rutas y compara las respuestas del rival.'),
    ('Jaques encadenados', 'Predominan los jaques y son frecuentes los mates. Antes de elegir, comprueba escapes, bloqueos y capturas.'),
    ('Capturas y material', 'Son frecuentes los intercambios con ganancia material. Cuenta las recapturas y el balance al final de cada variante.'),
]


def export(frame: pd.DataFrame) -> dict:
    avg = frame.groupby('cluster').mean(numeric_only=True)
    # Las etiquetas son editoriales y dependen de los perfiles observados.
    if (len(avg) != 3 or avg.n_pieces.idxmin() != 0 or avg.mobility.idxmin() != 0
            or avg.frac_checks.idxmax() != 1 or avg.ends_in_mate.idxmax() != 1
            or avg.frac_captures.idxmax() != 2 or avg.material_gain.idxmax() != 2):
        raise ValueError('Perfiles modificados: revisar nombres y recomendaciones')
    clusters, puzzles = [], []
    for i, (name, description) in enumerate(NAMES):
        group = frame.loc[frame.cluster == i]
        means = avg.loc[i]
        clusters.append(dict(id=i, name=name, description=description, count=len(group),
                             rating=round(means.Rating), pieces=round(means.n_pieces, 2),
                             length=round(means.solution_moves, 2),
                             checks=round(means.frac_checks, 4), captures=round(means.frac_captures, 4)))
        core = group.nsmallest(5, 'distance')
        rest = group.drop(core.index).sample(n=995, random_state=17)
        for row in pd.concat([core, rest]).itertuples():
            board = chess.Board(row.FEN)
            previous, *line = row.Moves.split()
            board.push_uci(previous)
            fen = board.fen()
            for move in line:
                board.push_uci(move)
            assert len(line) % 2 == 1
            puzzles.append(dict(id=row.Index, fen=fen, moves=line, rating=row.Rating,
                                cluster=i, representative=row.Index in core.index))
    catalog = dict(clusters=clusters, puzzles=puzzles)
    CATALOG.parent.mkdir(exist_ok=True, parents=True)
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
    frame[['cluster', 'distance', 'margin']].to_csv(REPORTS / 'assignments.csv', float_format='%.7f')
    return catalog


if __name__ == '__main__':
    print(export(assign(load()))['clusters'])
