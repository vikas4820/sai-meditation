const express = require('express')
const path = require('node:path')
const { InputError, toUTC, calculate } = require('./chart')
const { resolve, search } = require('./places')
const ingredients = require('./ingredients.json')

const app = express()
app.use(express.json({ limit: '16kb' }))
app.use('/static', express.static(path.join(__dirname, 'static')))
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'static/index.html')))
app.get('/api/places', (req, res) => res.json(search(req.query.q)))

app.post('/api/chart', (req, res) => {
  if (!req.body || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Expected a JSON object.' })
  }
  const { dob, unknown = false } = req.body
  if (typeof unknown !== 'boolean') {
    return res.status(400).json({ error: 'Expected a boolean for unknown.' })
  }
  const place = resolve(req.body.place)
  if (!place) throw new InputError('place', 'Select a city from the suggestions.')
  const tob = unknown ? '12:00' : req.body.tob
  const utc = toUTC(dob, tob, place.timezone)
  res.json({
    place, dob, tob, unknown, utc: utc.toInstant().toString().replace('Z', '+00:00'),
    ingredients, ...calculate(utc, place)
  })
})

app.use((err, req, res, next) => {
  if (err instanceof InputError) return res.status(422).json({ field: err.field, error: err.message })
  if (err.status < 500) return res.status(err.status).json({ error: 'Invalid JSON request or payload size.' })
  console.error(err.message)
  res.status(500).json({ error: 'Could not calculate this chart.' })
})

if (require.main === module) {
  const port = Number(process.env.PORT || 5051)
  app.listen(port, () => console.log('Listening on http://localhost:' + port))
}
module.exports = app
