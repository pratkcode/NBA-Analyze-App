"""
Tune and test the Elo model. Run from server/:  .venv/bin/python python/backtest.py

Settings are chosen on the TUNE seasons only and then scored on TEST seasons they never saw.
"""
import itertools

import elo
import nba_bridge as nba

WARM_UP = range(nba.ELO_FIRST_SEASON, 2019)   # only gives teams sensible starting ratings
TUNE = [2019, 2020, 2021, 2022]
TEST = [2023, 2024, 2025]
GRID = {'k': [16, 20, 24], 'home': [20, 30, 40, 50], 'b2b': [30, 45, 60, 75], 'carry': [0.4, 0.5, 0.6, 0.7]}


def score(predictions, years):
    return elo.evaluate([x for y in years for x in predictions[y]])


def main():
    seasons = {y: nba.finished_games(y) for y in [*WARM_UP, *TUNE, *TEST]}
    tuning = {y: seasons[y] for y in [*WARM_UP, *TUNE]}
    best = min((dict(zip(GRID, v)) for v in itertools.product(*GRID.values())),
               key=lambda p: score(elo.replay(tuning, **p)[1], TUNE)['brier'])
    print('Best settings on tuning seasons:', best)
    for name, params in (('best', best), ('elo.DEFAULTS', elo.DEFAULTS)):
        _, predictions = elo.replay(seasons, **params)
        print(f'\n{name}')
        for label, years in [('tune', TUNE), ('TEST', TEST)] + [(nba.season_str(y), [y]) for y in TEST]:
            s = score(predictions, years)
            print(f"  {label:8} {s['games']} games  accuracy {s['accuracy']:.1%}  "
                  f"always home {s['home_baseline']:.1%}  Brier {s['brier']:.4f}")


if __name__ == '__main__':
    main()
