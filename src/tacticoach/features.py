"""Variables estructurales de un puzzle de Lichess.

Formato de Lichess: `FEN` es la posición *antes* de la jugada del rival;
el primer movimiento de `Moves` es esa jugada y el resto es la solución,
alternando jugador y rival. Las variables se calculan desde el punto de
vista del jugador que resuelve el puzzle.

Las variables no usan los temas (`Themes`) de Lichess: los temas se
reservan para interpretar los grupos.
"""

from __future__ import annotations

import chess
import pandas as pd

PIECE_VALUES = {
    chess.PAWN: 1,
    chess.KNIGHT: 3,
    chess.BISHOP: 3,
    chess.ROOK: 5,
    chess.QUEEN: 9,
    chess.KING: 0,
}
PIECE_NAMES = {
    chess.PAWN: "pawn",
    chess.KNIGHT: "knight",
    chess.BISHOP: "bishop",
    chess.ROOK: "rook",
    chess.QUEEN: "queen",
    chess.KING: "king",
}
# Material sin reyes al inicio de una partida (39 por bando).
MAX_MATERIAL = 78


def material(board: chess.Board, color: chess.Color) -> int:
    return sum(
        PIECE_VALUES[piece.piece_type]
        for piece in board.piece_map().values()
        if piece.color == color
    )


def balance(board: chess.Board, color: chess.Color) -> int:
    return material(board, color) - material(board, not color)


def puzzle_features(fen: str, moves: str) -> dict[str, float | str]:
    board = chess.Board(fen)
    uci_moves = moves.split()
    if not board.is_valid() or len(uci_moves) < 2 or len(uci_moves) % 2:
        raise ValueError(f"Posición o línea incompleta: {fen}")
    board.push_uci(uci_moves[0])
    player = board.turn

    start_balance = balance(board, player)
    total_material = material(board, chess.WHITE) + material(board, chess.BLACK)
    start_pieces = len(board.piece_map())
    start_mobility = board.legal_moves.count()
    in_check_start = board.is_check()

    first = chess.Move.from_uci(uci_moves[1])
    first_piece = board.piece_at(first.from_square).piece_type
    first_capture = board.is_capture(first)
    first_check = board.gives_check(first)

    player_moves = checks = captures = promotions = 0
    min_balance = start_balance
    for ply, uci in enumerate(uci_moves[1:]):
        move = board.parse_uci(uci)
        if not move:
            raise ValueError("Movimiento nulo")
        if ply % 2 == 0:
            player_moves += 1
            checks += board.gives_check(move)
            captures += board.is_capture(move)
            promotions += move.promotion is not None
        board.push(move)
        min_balance = min(min_balance, balance(board, player))

    end_balance = balance(board, player)
    return {
        "solution_moves": player_moves,
        "n_pieces": start_pieces,
        "phase": total_material / MAX_MATERIAL,
        "start_balance": start_balance,
        "material_gain": end_balance - start_balance,
        # Material cedido por debajo del inicial durante la solución.
        "sacrifice_depth": start_balance - min_balance,
        "frac_checks": checks / player_moves,
        "frac_captures": captures / player_moves,
        "has_promotion": int(promotions > 0),
        "ends_in_mate": int(board.is_checkmate()),
        "first_capture": int(first_capture),
        "first_check": int(first_check),
        "first_quiet": int(not first_capture and not first_check),
        "first_piece": PIECE_NAMES[first_piece],
        "mobility": start_mobility,
        "in_check_start": int(in_check_start),
    }


def build_features(puzzles: pd.DataFrame) -> pd.DataFrame:
    """Calcula las variables de cada puzzle; índice = `PuzzleId`."""
    rows = [
        puzzle_features(fen, moves)
        for fen, moves in zip(puzzles["FEN"], puzzles["Moves"])
    ]
    return pd.DataFrame(rows, index=puzzles["PuzzleId"])
