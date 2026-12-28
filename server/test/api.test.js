const test = require('node:test')
const assert = require('node:assert')
const path = require('path')

process.env.PYTHON = path.join(__dirname, 'fake_bridge.js')
const app = require('../app')
const nba = require('../services/nbaStats')

let server, base
test.before(async () => {
  nba.start()
  server = app.listen(0)
  await new Promise(resolve => server.once('listening', resolve))
  base = `http://localhost:${server.address().port}/api`
})
test.after(() => { nba.stop(); server.close(); server.closeAllConnections() })

const get = async url => {
  const res = await fetch(base + url)
  return { status: res.status, body: await res.json() }
}

test('passes cleaned-up parameters to the data service', async () => {
  const { body } = await get('/leaders?stat=ast&limit=9999&season=2024')
  assert.deepEqual(body.params, { stat: 'ast', limit: 50, season: '2024' })
  const compare = await get('/players/compare?ids=1,x,2,3,4,5')
  assert.equal(compare.body.params.ids, '1,2,3,4')
})

test('rejects ids that are not numbers', async () => {
  assert.deepEqual(await get('/players/abc'), { status: 400, body: { error: 'Invalid id.' } })
})

test('passes on error status and message', async () => {
  assert.deepEqual(await get('/players/5'), { status: 404, body: { error: 'Player not found.' } })
})

test('unknown routes return JSON', async () => {
  assert.deepEqual(await get('/nope'), { status: 404, body: { error: 'Not found.' } })
})

test('simultaneous and repeated requests share one lookup', async () => {
  const both = await Promise.all([get('/teams'), get('/teams')])
  const later = await get('/teams')
  assert.deepEqual([...both, later].map(r => r.body.call), [1, 1, 1])
})

test('stale data is flagged and not cached', async () => {
  const first = await get('/standings'), second = await get('/standings')
  assert.equal(first.body.stale, true)
  assert.equal(second.body.call, 2)
})

test('recovers after the data service crashes', async () => {
  const before = (await get('/scoreboard')).body.pid
  assert.equal((await get('/teams/1/history')).status, 503)
  await new Promise(resolve => setTimeout(resolve, 2500)) // it restarts after 2 s
  const after = await get('/games/recent')
  assert.equal(after.status, 200)
  assert.notEqual(after.body.pid, before)
})
