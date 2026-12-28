import { useApi } from './useApi'
import {
  getTeams, getTeamList, getTeamProfile, getTeamHistory, compareTeams,
  getStandings, getRecentGames, getScoreboard,
} from '../services/api'

export const useTeams = season => useApi(() => getTeams(season), [season])
export const useTeamList = () => useApi(() => getTeamList().then(r => r.data), [])
export const useTeamProfile = (id, season) => useApi(() => getTeamProfile(id, season), [id, season], { enabled: !!id })
export const useTeamHistory = id => useApi(() => getTeamHistory(id), [id], { enabled: !!id })
export const useCompareTeams = (ids, season) => useApi(() => compareTeams(ids, season), [ids.join(','), season], { enabled: ids.length >= 2 })

// { conferences: [{ name, abbreviation, teams: [...] }] }
export const useStandings = season => useApi(() => getStandings(season), [season])
export const useRecentGames = (limit = 10) => useApi(() => getRecentGames(limit), [limit])
// Today's games (or the next day with games): { date, is_today, games }
export const useScoreboard = () => useApi(() => getScoreboard(), [], { pollDelay: scoreboardDelay })

// Refresh every 30 s while games are on. Before tip-off, check at the next start time
// (at most 5 minutes away). Stop once every game is final.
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
