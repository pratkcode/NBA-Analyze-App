import React from 'react'
import { Link } from 'react-router-dom'
import Card from '../components/Card'
import LoadingSkeleton from '../components/LoadingSkeleton'
import ErrorState from '../components/ErrorState'
import { StatTile, TableWrap } from '../components/Stats'
import { usePredictions } from '../hooks/useTeams'
import { usePageTitle } from '../hooks/usePageTitle'
import { fixed, longDate, pct } from '../utils/format'
import { seasonLabel } from '../utils/season'

export default function Predictions(){
  usePageTitle('Predictions')
  const { data, loading, error, reload } = usePredictions()

  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold">Win Predictions</h1>
      <p className="text-white/60 mt-1 mb-6 max-w-2xl">Win chances from an Elo model: team ratings that move after every game, adjusted for home court and back-to-backs. It doesn't know about injuries or trades.</p>
      {loading && <LoadingSkeleton className="h-96" />}
      {error && <Card><ErrorState error={error} onRetry={reload} /></Card>}
      {data && (
        <div className="grid lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            <Games data={data} />
            {data.track_record.overall && <TrackRecord record={data.track_record} />}
          </div>
          <Ratings teams={data.ratings} />
        </div>
      )}
    </div>
  )
}

function Games({ data }){
  return (
    <Card>
      <h2 className="font-semibold mb-4">{data.is_today ? "Today's games" : `Next games · ${longDate(data.date)}`}</h2>
      {data.games.length === 0 && <div className="text-sm text-white/60">No games to predict.</div>}
      <ul className="grid sm:grid-cols-2 gap-4">
        {data.games.map(g => <Game key={g.id} game={g} />)}
      </ul>
    </Card>
  )
}

function Game({ game: g }){
  const homeFavored = g.home_win_prob >= 0.5
  const favorite = homeFavored ? g.home : g.away
  const underdog = homeFavored ? g.away : g.home
  const correct = g.state === 'post' ? favorite.score > underdog.score : null
  return (
    <li className="rounded-lg bg-white/5 p-4 text-sm">
      <TeamLine team={g.away} prob={g.away_win_prob} favored={!homeFavored} b2b={g.away_b2b} showScore={g.state !== 'pre'} />
      <TeamLine team={g.home} prob={g.home_win_prob} favored={homeFavored} b2b={g.home_b2b} showScore={g.state !== 'pre'} home />
      <div className="mt-3 flex justify-between text-xs text-white/50">
        <span>{g.status}</span>
        {correct !== null && <span className={correct ? 'text-emerald-400' : 'text-red-400'}>{correct ? 'Correct pick' : 'Wrong pick'}</span>}
      </div>
    </li>
  )
}

function TeamLine({ team, prob, favored, b2b, showScore, home }){
  return (
    <div className="mb-2.5">
      <div className="flex items-center gap-2">
        <img src={team.logo} alt="" className="w-5 h-5" loading="lazy" />
        <Link to={`/teams/${team.id}`} className={`hover:text-accent transition-colors ${favored ? 'font-semibold' : 'text-white/70'}`}>{team.nickname}</Link>
        <span className="text-xs text-white/40">{[home && 'home', b2b && 'back-to-back'].filter(Boolean).join(' · ')}</span>
        {showScore && <span className="ml-auto tabular-nums text-white/60">{team.score}</span>}
        <span className={`tabular-nums w-10 text-right ${showScore ? '' : 'ml-auto'} ${favored ? 'font-semibold' : 'text-white/60'}`}>{pct(prob, 0)}</span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-white/5 overflow-hidden">
        <div className={`h-full rounded-full ${favored ? 'bg-accent' : 'bg-white/25'}`} style={{ width: pct(prob, 1) }} />
      </div>
    </div>
  )
}

function TrackRecord({ record }){
  const { overall, seasons, calibration } = record
  return (
    <Card>
      <h2 className="font-semibold">How accurate is it?</h2>
      <p className="text-xs text-white/40 mt-1 mb-5">Each game was predicted using only earlier games. The model's settings were chosen on seasons before {seasonLabel(seasons[seasons.length - 1].season)}, so none of these games were used for tuning.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
        <StatTile label="Correct picks" value={pct(overall.accuracy)} />
        <StatTile label="Always picking home" value={pct(overall.home_baseline)} />
        <StatTile label="Brier score" value={fixed(overall.brier, 3)} sub="Lower is better; coin flip = 0.250" />
        <StatTile label="Games tested" value={overall.games.toLocaleString()} />
      </div>
      <div className="grid md:grid-cols-2 gap-8">
        <div>
          <h3 className="text-sm font-semibold mb-2">By season</h3>
          <TableWrap minWidth={0}>
            <thead><Head cells={['Season', 'Games', 'Correct', 'Home', 'Brier']} /></thead>
            <tbody>
              {seasons.map(s => <Row key={s.season} cells={[seasonLabel(s.season), s.games, pct(s.accuracy), pct(s.home_baseline), fixed(s.brier, 3)]} />)}
            </tbody>
          </TableWrap>
        </div>
        <div>
          <h3 className="text-sm font-semibold mb-2">Is its confidence right?</h3>
          <TableWrap minWidth={0}>
            <thead><Head cells={["Favorite's chance", 'Games', 'Predicted', 'Actually won']} /></thead>
            <tbody>
              {calibration.map(c => <Row key={c.from} cells={[`${pct(c.from, 0)}–${pct(c.to, 0)}`, c.games, pct(c.predicted), pct(c.actual)]} />)}
            </tbody>
          </TableWrap>
        </div>
      </div>
    </Card>
  )
}

const Head = ({ cells }) => (
  <tr className="text-xs text-white/50">{cells.map((c, i) => <th key={c} className={`font-normal pb-2 ${i ? 'text-right pl-2' : 'text-left'}`}>{c}</th>)}</tr>
)
const Row = ({ cells }) => (
  <tr className="border-t border-white/5">{cells.map((c, i) => <td key={i} className={`py-1.5 ${i ? 'text-right pl-2' : 'whitespace-nowrap'}`}>{c}</td>)}</tr>
)

function Ratings({ teams }){
  return (
    <Card>
      <h2 className="font-semibold">Power ratings</h2>
      <p className="text-xs text-white/40 mt-1 mb-3">1500 is average. A 100-point gap means about a 64% chance to win at a neutral site.</p>
      <ol className="text-sm">
        {teams.map((t, i) => (
          <li key={t.id} className="flex items-center gap-3 border-t border-white/5 py-1.5 first:border-0">
            <span className="w-5 text-white/40 tabular-nums">{i + 1}</span>
            <img src={t.logo} alt="" className="w-5 h-5" loading="lazy" />
            <Link to={`/teams/${t.id}`} className="flex-1 hover:text-accent transition-colors">{t.nickname}</Link>
            {t.wins != null && <span className="text-xs text-white/40 tabular-nums">{t.wins}-{t.losses}</span>}
            <span className="font-semibold tabular-nums w-10 text-right">{t.rating}</span>
          </li>
        ))}
      </ol>
    </Card>
  )
}
