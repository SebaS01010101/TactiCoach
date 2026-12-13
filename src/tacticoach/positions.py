"""Diagnóstico posicional y validación de las líneas de la muestra."""
from pathlib import Path
import hashlib

import chess
import pandas as pd


def describe_position(fen: str, moves: str) -> dict[str, int | str]:
    """Calcula descriptores antes de consultar la respuesta del jugador."""
    board = chess.Board(fen)
    if not board.is_valid():
        raise ValueError(f"FEN inválido: {fen}")
    previous, *line = moves.split()
    if previous == "0000" or len(line) % 2 != 1:
        raise ValueError(f"Secuencia incompleta: {moves}")
    board.push_uci(previous)
    player = board.turn
    result: dict[str, int | str] = {"position": " ".join(board.fen().split()[:4])}
    for color, side in ((player, "own"), (not player, "opp")):
        for kind in chess.PIECE_TYPES:
            result[f"{side}_{chess.piece_name(kind)}"] = len(board.pieces(kind, color))
        king = board.king(color)
        ring = chess.SquareSet(chess.BB_KING_ATTACKS[king])
        result[f"{side}_ring"] = sum(board.is_attacked_by(not color, sq) for sq in ring)
        result[f"{side}_shield"] = len(ring & board.pieces(chess.PAWN, color))
        result[f"{side}_loose"] = sum(
            board.is_attacked_by(not color, sq) and not board.is_attacked_by(color, sq)
            for sq in chess.scan_forward(board.occupied_co[color] & ~board.kings)
        )
        result[f"{side}_center"] = sum(
            board.is_attacked_by(color, sq) for sq in chess.scan_forward(chess.BB_CENTER)
        )
    # push_uci comprueba la legalidad. Excluir también la jugada nula de análisis.
    for move in line:
        if move == "0000":
            raise ValueError(f"Jugada nula: {moves}")
        board.push_uci(move)
    return result


def build_positions(folder: Path) -> pd.DataFrame:
    """Reutiliza la caché solo para idénticos datos, código y versión de chess."""
    sample = folder / "puzzles_sample.parquet"
    target = folder / "positions.parquet"
    fingerprint = hashlib.sha256(
        sample.read_bytes() + Path(__file__).read_bytes() + chess.__version__.encode()
    ).hexdigest()
    if target.exists():
        cached = pd.read_parquet(target)
        if cached.attrs.get("sha256") == fingerprint:
            return cached
    puzzles = pd.read_parquet(sample, columns=["PuzzleId", "FEN", "Moves"])
    rows = []
    for puzzle in puzzles.itertuples(index=False):
        try:
            rows.append(describe_position(puzzle.FEN, puzzle.Moves))
        except ValueError as exc:
            raise ValueError(f"Error en puzzle {puzzle.PuzzleId}") from exc
    result = pd.DataFrame(rows, index=puzzles.PuzzleId)
    result.attrs["sha256"] = fingerprint
    result.to_parquet(target)
    return result


if __name__ == "__main__":
    print(build_positions(Path("data/processed")).describe().T)
