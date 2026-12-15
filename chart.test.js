const test = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const { calculate, toUTC } = require('./chart')
const app = require('./server')

const utc = toUTC('1990-08-15', '14:30', 'Asia/Kolkata')
const chart = calculate(utc, { lat: 19.076, lon: 72.8777 })
function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 0.01, `${actual} should be within 0.01° of ${expected}`)
}

test('Mumbai local time and sidereal angles', () => {
  assert.equal(utc.toInstant().toString(), '1990-08-15T09:00:00Z')
  assert.equal(chart.ascendant.sign, 'Scorpio')
  near(chart.ascendant.longitude, 230.732)
  near(chart.mc.longitude, 146.900)
})

test('Sun and Moon positions', () => {
  const [sun, moon] = chart.planets
  near(sun.longitude, 118.555)
  near(moon.longitude, 51.307)
  assert.equal(moon.nakshatra, 'Rohini')
  assert.equal(moon.house, 7)
})

test('opposite nodes and twelve whole signs', () => {
  const [north, south] = chart.planets.slice(-2)
  near(Math.abs(north.longitude - south.longitude), 180)
  assert.deepEqual(chart.houses.map(h => h.cusp), Array.from({ length: 12 }, (_, i) => (210 + i * 30) % 360))
})

test('reject skipped time and choose first occurrence of repeated time', () => {
  assert.throws(() => toUTC('2024-03-10', '02:30', 'America/New_York'), /skipped/)
  assert.equal(toUTC('2024-11-03', '01:30', 'America/New_York').hour, 5)
})

test('places, noon fallback, ingredients and field errors', async t => {
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  const [city] = await (await fetch(url + '/api/places?q=Mumb')).json()
  const data = { dob: '1990-08-15', unknown: true, place: city.id }
  const post = body => fetch(url + '/api/chart', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })
  const result = await (await post(data)).json()
  assert.equal(result.tob, '12:00')
  assert.equal(result.utc, '1990-08-15T06:30:00+00:00')
  assert.equal(result.ingredients.Moon, 'White rice')
  for (const invalid of [{ dob: '1900-02-29' }, { place: '?' }, { unknown: false, tob: '24:00' }]) {
    assert.equal((await post({ ...data, ...invalid })).status, 422)
  }
})

test('public directory serves the page and both browser assets', async t => {
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  for (const [route, type] of [['/', 'text/html'], ['/static/app.js', 'javascript'], ['/static/style.css', 'text/css']]) {
    const response = await fetch(url + route)
    assert.equal(response.status, 200)
    assert.ok(response.headers.get('content-type').includes(type))
  }
  assert.equal((await fetch(url + '/cities.json')).status, 404)
})
