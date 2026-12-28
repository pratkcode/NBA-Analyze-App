// How long to wait before refreshing today's games: every 30 s while games are on; before
// tip-off, at the next start time (at most 5 minutes away). null = stop, every game is final.
const LIVE_REFRESH = 30 * 1000
const PREGAME_REFRESH = 5 * 60 * 1000

export function scoreboardDelay(board, now = Date.now()) {
  if (!board?.is_today) return null
  if (board.games.some(g => g.state === 'in')) return LIVE_REFRESH
  const starts = board.games.filter(g => g.state === 'pre').map(g => new Date(g.start).getTime())
  if (!starts.length) return null
  const wait = Math.min(...starts) - now
  return Number.isNaN(wait) ? PREGAME_REFRESH : Math.min(Math.max(wait, LIVE_REFRESH), PREGAME_REFRESH)
}
