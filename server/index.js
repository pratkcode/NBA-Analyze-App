require('dotenv').config()
const app = require('./app')
const nba = require('./services/nbaStats')

// Start the nba_api data service and preload league data in the background.
nba.start()
setTimeout(nba.warmUp, 1000)

const PORT = process.env.PORT || 4000
const server = app.listen(PORT, () => console.log('Server listening on', PORT))

function shutdown() {
  nba.stop()
  server.close(() => process.exit(0))
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
