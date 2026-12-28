#!/usr/bin/env node
// Stands in for the Python service in tests: same line-based JSON protocol, no NBA.com.
const calls = {}
const send = msg => process.stdout.write(JSON.stringify(msg) + '\n')
send({ id: null, ready: true })
require('readline').createInterface({ input: process.stdin }).on('line', line => {
  const { id, method, params } = JSON.parse(line)
  calls[method] = (calls[method] || 0) + 1
  if (method === 'team_history') process.exit(1) // simulate a crash
  if (method === 'player_profile') return send({ id, ok: false, status: 404, error: 'Player not found.' })
  const data = { method, params, call: calls[method], pid: process.pid }
  setTimeout(() => send({ id, ok: true, data, stale: method === 'standings' }), 20)
})
