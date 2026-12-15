const cities = require('./cities.json')
const byId = new Map(cities.map(city => [city.id, city]))
const normalize = text => text.normalize('NFKD').replace(/\p{M}/gu, '').trim().toLowerCase()
const index = cities.map(city => ({ key: normalize(city.name), city }))

function search(query) {
  if (typeof query !== 'string' || query.length > 120) return []
  const prefix = normalize(query)
  if (prefix.length < 2) return []
  const matches = []
  for (const { key, city } of index) {
    if (key.startsWith(prefix)) matches.push(city)
    if (matches.length === 8) break
  }
  return matches
}

function resolve(place) {
  if (typeof place !== 'string' || place.length > 120) return
  if (byId.has(place)) return byId.get(place)
  const name = normalize(place)
  const matches = index.filter(({ key }) => key === name || key.startsWith(name + ', '))
  if (matches.length === 1) return matches[0].city
}

module.exports = { search, resolve }
