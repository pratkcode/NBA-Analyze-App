import json
import os
import sys
import tempfile
import unittest
from datetime import datetime
from unittest import mock

HERE = os.path.dirname(__file__)
_cache = tempfile.TemporaryDirectory()
os.environ['NBA_CACHE_DIR'] = _cache.name  # never touch the real cache
sys.path.insert(0, os.path.join(HERE, '..'))
import nba_bridge as nba


def setUpModule():
    # Any test that reaches the network by mistake fails instead of calling NBA.com.
    patcher = mock.patch('requests.sessions.Session.request', side_effect=AssertionError('network call in a test'))
    patcher.start()
    unittest.addModuleCleanup(patcher.stop)
    unittest.addModuleCleanup(_cache.cleanup)


class PER(unittest.TestCase):
    """Real 2023-24 totals, checked against the PER published by Basketball-Reference."""

    @classmethod
    def setUpClass(cls):
        with open(os.path.join(HERE, 'fixtures', 'per_2023_24.json')) as f:
            data = json.load(f)
        rows = {k: [dict(zip(t['columns'], r)) for r in t['rows']] for k, t in data.items()}
        cls.players = rows['players']
        cls.per = nba.compute_per(rows['players'], rows['team_totals'], rows['team_pace'])

    def test_matches_basketball_reference(self):
        for name, player_id, expected in [('Jokić', 203999, 31.0), ('Antetokounmpo', 203507, 29.9), ('Dončić', 1629029, 28.1)]:
            with self.subTest(name):
                self.assertAlmostEqual(self.per[player_id], expected, delta=0.2)

    def test_league_average_is_15(self):
        minutes = {p['PLAYER_ID']: p['MIN'] for p in self.players if p['PLAYER_ID'] in self.per}
        average = sum(self.per[i] * m for i, m in minutes.items()) / sum(minutes.values())
        self.assertAlmostEqual(average, 15, places=1)

    def test_no_data(self):
        self.assertEqual(nba.compute_per([], [], []), {})


class Seasons(unittest.TestCase):
    def test_current_season_starts_in_september(self):
        self.assertEqual(nba.current_season_year(datetime(2026, 8, 31)), 2025)
        self.assertEqual(nba.current_season_year(datetime(2026, 9, 1)), 2026)
        self.assertEqual(nba.current_season_year(datetime(2027, 1, 1)), 2026)

    def test_labels(self):
        self.assertEqual(nba.season_str(2026), '2026-27')
        self.assertEqual(nba.season_str(1999), '1999-00')

    def test_invalid(self):
        for value in ('abc', '1990', '3000'):
            with self.subTest(value), self.assertRaises(nba.BridgeError) as e:
                nba.parse_season(value)
            self.assertEqual(e.exception.status, 400)


class Search(unittest.TestCase):
    def names(self, q):
        with mock.patch.object(nba, 'league_players', side_effect=nba.BridgeError(502, 'down')):
            return [p['full_name'] for p in nba.m_search_players(q)]

    def test_accents_are_optional(self):
        self.assertIn('Luka Dončić', self.names('doncic'))
        self.assertIn('Luka Dončić', self.names('Dončić'))
        self.assertIn('Nikola Jokić', self.names('  JOKIC '))

    def test_short_queries_return_nothing(self):
        self.assertEqual(self.names('a'), [])

    def test_letters_without_a_separate_accent(self):
        self.assertEqual(nba.search_key('Đorđe Łukasz Ø'), 'dorde lukasz o')


class Games(unittest.TestCase):
    def row(self, game, team, matchup, pts, wl):
        return {'GAME_ID': game, 'GAME_DATE': '2025-12-13', 'TEAM_ID': team, 'MATCHUP': matchup, 'PTS': pts, 'WL': wl}

    def test_neutral_site_games_are_kept(self):
        nyk, orl = 1610612752, 1610612753
        log = [self.row('1', orl, 'ORL @ NYK', 120, 'L'), self.row('1', nyk, 'NYK @ ORL', 132, 'W'),
               self.row('2', orl, 'ORL @ NYK', 99, 'W'), self.row('2', nyk, 'NYK vs. ORL', 90, 'L')]
        with mock.patch.object(nba, '_league_game_log', return_value=log):
            neutral, normal = nba._games_from_log(2025)
        self.assertTrue(neutral['neutral'])
        self.assertEqual({neutral['home']['id'], neutral['away']['id']}, {nyk, orl})
        self.assertFalse(normal['neutral'])
        self.assertEqual(normal['home']['id'], nyk)


class Fetch(unittest.TestCase):
    def setUp(self):
        nba._mem_cache.clear()
        nba._outage_until = 0.0
        nba._ctx.stale = False
        for name, value in (('MIN_INTERVAL', 0), ('JITTER', 0), ('RETRY_DELAYS', [0, 0]), ('log', lambda *a: None)):
            p = mock.patch.object(nba, name, value)
            p.start()
            self.addCleanup(p.stop)

    def test_fresh_data_is_cached(self):
        fn = mock.Mock(return_value=[1])
        self.assertEqual(nba.fetch('cached', 60, fn), [1])
        self.assertEqual(nba.fetch('cached', 60, fn), [1])
        fn.assert_called_once()

    def test_cache_survives_a_restart(self):
        nba.fetch('disk', 60, lambda: [1])
        nba._mem_cache.clear()
        self.assertEqual(nba.fetch('disk', 60, mock.Mock(side_effect=OSError)), [1])

    def test_retries_then_succeeds(self):
        fn = mock.Mock(side_effect=[OSError('timeout'), [2]])
        self.assertEqual(nba.fetch('retry', 60, fn), [2])

    def test_outage_serves_old_data_marked_stale(self):
        nba.fetch('old', 60, lambda: [1])
        down = mock.Mock(side_effect=OSError('down'))
        self.assertEqual(nba.fetch('old', 0, down), [1])
        self.assertTrue(nba._ctx.stale)
        self.assertEqual(down.call_count, 3)
        nba.fetch('old', 0, down)  # during the cooldown NBA.com is not contacted again
        self.assertEqual(down.call_count, 3)

    def test_outage_without_saved_data_is_an_error(self):
        with self.assertRaises(nba.BridgeError) as e:
            nba.fetch('never-seen', 60, mock.Mock(side_effect=OSError('down')))
        self.assertEqual(e.exception.status, 502)

    def test_results_built_from_stale_data_are_not_kept(self):
        nba.fetch('src', 60, lambda: [1])
        build = mock.Mock(side_effect=lambda: nba.fetch('src', 0, mock.Mock(side_effect=OSError('down'))))
        for _ in range(2):
            nba._ctx.stale = False
            nba.derived('d', 60, build)
            self.assertTrue(nba._ctx.stale)
        self.assertEqual(build.call_count, 2)


if __name__ == '__main__':
    unittest.main()
