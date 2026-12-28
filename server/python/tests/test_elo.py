import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
import elo


class WinProbability(unittest.TestCase):
    def test_known_values(self):
        self.assertEqual(elo.win_probability(0), 0.5)
        self.assertAlmostEqual(elo.win_probability(100), 0.64, places=2)
        self.assertAlmostEqual(elo.win_probability(80) + elo.win_probability(-80), 1)


class Ratings(unittest.TestCase):
    def test_home_court_only_counts_away_from_neutral_sites(self):
        m = elo.Elo()
        self.assertGreater(m.predict('A', 'B', '2024-01-01'), 0.5)
        self.assertEqual(m.predict('A', 'B', '2024-01-01', neutral=True), 0.5)

    def test_points_move_from_loser_to_winner(self):
        m = elo.Elo()
        m.update('A', 'B', '2024-01-01', 90, 100)
        self.assertGreater(m.rating('B'), elo.START)
        self.assertAlmostEqual(m.rating('A') + m.rating('B'), 2 * elo.START)

    def test_blowouts_move_ratings_more(self):
        close, blowout = elo.Elo(), elo.Elo()
        close.update('A', 'B', '2024-01-01', 101, 100)
        blowout.update('A', 'B', '2024-01-01', 130, 100)
        self.assertGreater(blowout.rating('A'), close.rating('A'))

    def test_back_to_back_lowers_win_chance(self):
        m = elo.Elo()
        m.last_played['A'] = '2024-01-31'
        self.assertTrue(m.is_back_to_back('A', '2024-02-01'))
        self.assertFalse(m.is_back_to_back('A', '2024-02-02'))
        self.assertLess(m.predict('A', 'B', '2024-02-01'), m.predict('A', 'B', '2024-02-02'))

    def test_new_season_moves_ratings_toward_average(self):
        m = elo.Elo(carry=0.5)
        m.ratings = {'A': 1600.0, 'B': 1400.0}
        m.new_season()
        self.assertEqual(m.ratings, {'A': 1550.0, 'B': 1450.0})


class Backtest(unittest.TestCase):
    def test_predictions_never_use_later_games(self):
        games = [('2024-01-01', 'A', 'B', 100, 90, False), ('2024-01-03', 'B', 'A', 90, 100, False)]
        flipped = [games[0], ('2024-01-03', 'B', 'A', 100, 90, False)]
        _, first = elo.replay({2023: games})
        _, second = elo.replay({2023: flipped})
        self.assertEqual([p for p, _ in first[2023]], [p for p, _ in second[2023]])

    def test_evaluate(self):
        result = elo.evaluate([(0.8, True), (0.6, False), (0.3, False), (0.5, True)])
        self.assertEqual((result['games'], result['accuracy'], result['home_baseline']), (4, 0.75, 0.5))
        self.assertAlmostEqual(result['brier'], (0.04 + 0.36 + 0.09 + 0.25) / 4)
        self.assertIsNone(elo.evaluate([]))

    def test_calibration_groups_by_favourite(self):
        # 25% for the home team is a 75% favourite on the road.
        [bucket] = elo.calibration([(0.75, True), (0.25, False), (0.75, False), (0.25, False)])
        self.assertEqual((bucket['from'], bucket['games'], bucket['actual']), (0.7, 4, 0.75))


if __name__ == '__main__':
    unittest.main()
