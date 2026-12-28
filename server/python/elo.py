"""
Elo ratings and win probabilities for NBA games. Pure Python: no network, no nba_api.

Every team has a rating (average 1500). Before a game, the rating gap, home court and
back-to-back games give a win probability. After it, points move from the loser to the
winner: more for upsets and big wins. Ratings only ever use games that were already
played, so past predictions are a fair test of the model.
"""
from datetime import date

START = 1500.0

# HOME, B2B, K and CARRY were chosen on the 2019-20 to 2022-23 seasons only (see backtest.py).
# Later seasons were not used for tuning, so their accuracy is a genuine test.
DEFAULTS = {
    'k': 20.0,       # how fast ratings react to one result
    'home': 40.0,    # home court, in rating points
    'b2b': 45.0,     # penalty for playing on consecutive days
    'carry': 0.5,    # share of last season's rating kept (the rest returns to average)
}


def win_probability(diff):
    """Chance of winning for a team that is `diff` rating points better."""
    return 1 / (1 + 10 ** (-diff / 400))


def _days_between(a, b):
    return (date.fromisoformat(b) - date.fromisoformat(a)).days


class Elo:
    def __init__(self, **params):
        self.p = {**DEFAULTS, **params}
        self.ratings = {}
        self.last_played = {}

    def rating(self, team):
        return self.ratings.get(team, START)

    def new_season(self):
        """Pull every team part of the way back to average: rosters change over the summer."""
        c = self.p['carry']
        self.ratings = {t: START + c * (r - START) for t, r in self.ratings.items()}
        self.last_played = {}

    def is_back_to_back(self, team, day):
        last = self.last_played.get(team)
        return bool(last) and _days_between(last, day) == 1

    def edge(self, home, away, day, neutral=False):
        """Home team's advantage in rating points, including home court and rest.
        At a neutral site neither team gets the home bonus."""
        diff = self.rating(home) - self.rating(away) + (0 if neutral else self.p['home'])
        if self.is_back_to_back(home, day):
            diff -= self.p['b2b']
        if self.is_back_to_back(away, day):
            diff += self.p['b2b']
        return diff

    def predict(self, home, away, day, neutral=False):
        """Probability that the home team wins."""
        return win_probability(self.edge(home, away, day, neutral))

    def update(self, home, away, day, home_score, away_score, neutral=False):
        diff = self.edge(home, away, day, neutral)
        home_won = home_score > away_score
        # Bigger wins count more, but less so when the favourite was expected to win big.
        margin = abs(home_score - away_score)
        winner_edge = diff if home_won else -diff
        multiplier = (margin + 3) ** 0.8 / (7.5 + 0.006 * winner_edge)
        change = self.p['k'] * multiplier * (home_won - win_probability(diff))
        self.ratings[home] = self.rating(home) + change
        self.ratings[away] = self.rating(away) - change
        self.last_played[home] = self.last_played[away] = day


def replay(seasons, **params):
    """Play through {season: [game, ...]} in order, predicting each game before learning its
    result. A game is (date, home, away, home_score, away_score, neutral).
    Returns (model, {season: [(home_win_probability, home_won), ...]})."""
    model = Elo(**params)
    predictions = {}
    for i, season in enumerate(sorted(seasons)):
        if i:
            model.new_season()
        out = predictions[season] = []
        for day, home, away, hs, as_, neutral in sorted(seasons[season]):
            out.append((model.predict(home, away, day, neutral), hs > as_))
            model.update(home, away, day, hs, as_, neutral)
    return model, predictions


def evaluate(predictions):
    """Accuracy and Brier score (mean squared error of the probability: lower is better, always
    saying 50% scores 0.25), next to the baseline of always picking the home team."""
    n = len(predictions)
    if not n:
        return None
    home_rate = sum(won for _, won in predictions) / n
    return {
        'games': n,
        'accuracy': sum((p >= 0.5) == won for p, won in predictions) / n,
        'home_baseline': home_rate,
        'brier': sum((p - won) ** 2 for p, won in predictions) / n,
    }


def calibration(predictions, width=0.1):
    """Do 70% favourites win about 70% of the time? Groups games by the favourite's chance."""
    buckets = {}
    steps = round(0.5 / width)
    for p, won in predictions:
        fav = max(p, 1 - p)
        b = min(int((fav - 0.5) / width + 1e-9), steps - 1)
        buckets.setdefault(b, []).append((fav, won if p >= 0.5 else not won))
    return [{
        'from': round(0.5 + b * width, 2), 'to': round(0.5 + (b + 1) * width, 2), 'games': len(g),
        'predicted': sum(f for f, _ in g) / len(g), 'actual': sum(w for _, w in g) / len(g),
    } for b, g in sorted(buckets.items())]
