"""Comprueba la frontera entre el tablero mostrado y la continuación."""
import unittest

import chess

from tacticoach.positions import describe_position


class PositionTest(unittest.TestCase):
    def test_choice_of_solution_does_not_change_position(self):
        result = describe_position(chess.STARTING_FEN, "e2e4 c7c5")
        self.assertEqual(result, describe_position(chess.STARTING_FEN, "e2e4 e7e5"))
        board = chess.Board()
        board.push_uci("e2e4")
        self.assertEqual(result["position"], " ".join(board.fen().split()[:4]))
        self.assertEqual(result["own_pawn"], 8)
        self.assertEqual(result["own_shield"], 3)
        self.assertEqual(result["opp_shield"], 2)

    def test_reject_invalid_lines(self):
        for moves in ("e2e4", "0000 e7e5", "e2e4 0000", "e2e4 e7e3"):
            with self.subTest(moves=moves), self.assertRaises(ValueError):
                describe_position(chess.STARTING_FEN, moves)
