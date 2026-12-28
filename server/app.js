// The Express app, separate from index.js so tests can use it without starting everything.
const express = require('express')
const cors = require('cors')
const rateLimit = require('express-rate-limit')
const api = require('./routes/api')

const app = express()
app.use(cors())
app.use(express.json())

// Limits requests to this server per visitor. NBA.com itself is protected separately by the
// Python service, which sends at most one request at a time with a pause between them.
app.use(rateLimit({ windowMs: 60 * 1000, max: 300 }))

app.use('/api', api)

app.get('/', (req, res) => res.send({ status: 'NBA Analytics API' }))

module.exports = app
