import test from 'node:test'
import assert from 'node:assert'
import { currentSeason, seasonLabel, seasonOptions } from '../src/utils/season.js'
import { fixed, ordinal, pct, shortDate, signed } from '../src/utils/format.js'
import { scoreboardDelay } from '../src/utils/scoreboard.js'

test('seasons change in September', () => {
  assert.equal(currentSeason(new Date(2026, 7, 31)), 2025)
  assert.equal(currentSeason(new Date(2026, 8, 1)), 2026)
  assert.equal(seasonLabel(1999), '1999-00')
  assert.equal(seasonOptions(1996).at(-1), 1996)
})

test('number formatting', () => {
  assert.equal(fixed(null), '—')
  assert.equal(fixed(0), '0.0')
  assert.equal(pct(0.512), '51.2%')
  assert.equal(signed(3.24), '+3.2')
  assert.equal(signed(-1.5), '-1.5')
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 112].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '112th'])
})

test('all NBA.com date formats give the same day', () => {
  const day = shortDate('2026-11-02')
  assert.equal(shortDate('Nov 02, 2026'), day)
  assert.equal(shortDate('20261102'), day)
  assert.equal(shortDate(''), '')
})

test('scoreboard refresh timing', () => {
  const now = Date.parse('2026-12-28T23:00:00Z')
  const board = (state, start, is_today = true) => ({ is_today, games: [{ state, start }] })
  assert.equal(scoreboardDelay(board('in', ''), now), 30_000)
  assert.equal(scoreboardDelay(board('pre', '2026-12-29T01:00:00Z'), now), 300_000)
  assert.equal(scoreboardDelay(board('pre', '2026-12-28T23:02:00Z'), now), 120_000)
  assert.equal(scoreboardDelay(board('pre', '2026-12-28T22:50:00Z'), now), 30_000)
  assert.equal(scoreboardDelay(board('post', ''), now), null)
  assert.equal(scoreboardDelay(board('pre', '2026-12-29T23:00:00Z', false), now), null)
})
