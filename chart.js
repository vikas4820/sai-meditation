const { Temporal } = require('@js-temporal/polyfill')
const swe = require('sweph')
const c = swe.constants
const signs = 'Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces'.split(' ')
const stars = [
  'Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha',
  'Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha',
  'Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishta','Shatabhisha',
  'Purva Bhadrapada','Uttara Bhadrapada','Revati'
]
const bodies = {
  Sun: c.SE_SUN, Moon: c.SE_MOON, Mercury: c.SE_MERCURY, Venus: c.SE_VENUS,
  Mars: c.SE_MARS, Jupiter: c.SE_JUPITER, Saturn: c.SE_SATURN, Rahu: c.SE_MEAN_NODE
}

class InputError extends Error {
  constructor(field, message) {
    super(message)
    this.field = field
  }
}

function toUTC(dob, tob, zone) {
  try {
    if (typeof dob !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(dob)) throw new RangeError()
    const date = Temporal.PlainDate.from(dob)
    if (date.year < 1900 || date.year > new Date().getFullYear()) throw new RangeError()
  } catch {
    throw new InputError('dob', 'Enter a valid date from 1900 through this year.')
  }
  if (typeof tob !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(tob)) {
    throw new InputError('tob', 'Enter a time from 00:00 to 23:59.')
  }
  const local = Temporal.PlainDateTime.from(dob + 'T' + tob)
  const zoned = local.toZonedDateTime(zone, { disambiguation: 'earlier' })
  if (!local.equals(zoned.toPlainDateTime())) {
    throw new InputError('tob', 'This local time was skipped by a clock change.')
  }
  return zoned.withTimeZone('UTC')
}

function calculate(utc, { lat, lon }) {
  swe.set_sid_mode(c.SE_SIDM_LAHIRI, 0, 0)
  const hour = utc.hour + utc.minute / 60 + utc.second / 3600
  const jd = swe.julday(utc.year, utc.month, utc.day, hour, c.SE_GREG_CAL)
  const angles = swe.houses_ex(jd, c.SEFLG_SIDEREAL, lat, lon, 'W')
  if (angles.flag < 0) throw new Error('House calculation failed')
  const [asc, mc] = angles.data.points
  const rising = Math.floor(asc / 30)

  function point(longitude) {
    const index = Math.floor(longitude / 30)
    return {
      longitude, sign: signs[index], degree: longitude % 30,
      house: (index - rising + 12) % 12 + 1,
      nakshatra: stars[Math.floor(longitude * 27 / 360)]
    }
  }

  const flags = c.SEFLG_MOSEPH | c.SEFLG_SIDEREAL | c.SEFLG_SPEED
  const planets = []
  for (const [name, body] of Object.entries(bodies)) {
    const result = swe.calc_ut(jd, body, flags)
    if (result.flag < 0) throw new Error(result.error)
    const [longitude,,, speed] = result.data
    planets.push({ name, retrograde: speed < 0, ...point(longitude) })
    if (name === 'Rahu') {
      planets.push({ name: 'Ketu', retrograde: speed < 0, ...point((longitude + 180) % 360) })
    }
  }
  const houses = angles.data.houses.map((cusp, i) => ({
    number: i + 1, sign: signs[(rising + i) % 12], cusp
  }))
  return { ascendant: point(asc), mc: point(mc), planets, houses }
}

module.exports = { InputError, toUTC, calculate }
