from datetime import datetime, timezone
from zoneinfo import ZoneInfo
import re
import swisseph as swe

SIGNS = 'Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces'.split()
STARS = ('Ashwini|Bharani|Krittika|Rohini|Mrigashira|Ardra|Punarvasu|Pushya|Ashlesha|'
         'Magha|Purva Phalguni|Uttara Phalguni|Hasta|Chitra|Swati|Vishakha|Anuradha|'
         'Jyeshtha|Mula|Purva Ashadha|Uttara Ashadha|Shravana|Dhanishta|Shatabhisha|'
         'Purva Bhadrapada|Uttara Bhadrapada|Revati').split('|')
BODIES = dict(Sun=swe.SUN, Moon=swe.MOON, Mercury=swe.MERCURY, Venus=swe.VENUS,
              Mars=swe.MARS, Jupiter=swe.JUPITER, Saturn=swe.SATURN, Rahu=swe.MEAN_NODE)


def to_utc(dob, tob, zone):
    try:
        if not isinstance(dob, str) or not re.fullmatch(r'\d{4}-\d\d-\d\d', dob):
            raise ValueError
        date = datetime.fromisoformat(dob)
        if not 1900 <= date.year <= datetime.now().year:
            raise ValueError
    except ValueError:
        raise ValueError('dob', 'Enter a valid date from 1900 through this year.')
    if not isinstance(tob, str) or not re.fullmatch(r'([01]\d|2[0-3]):[0-5]\d', tob):
        raise ValueError('tob', 'Enter a time from 00:00 to 23:59.')
    local = datetime.fromisoformat(dob + 'T' + tob).replace(tzinfo=ZoneInfo(zone))
    utc = local.astimezone(timezone.utc)
    if utc.astimezone(local.tzinfo) != local:
        raise ValueError('tob', 'This local time was skipped by a clock change.')
    return utc


def calculate(utc, lat, lon):
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    jd = swe.julday(utc.year, utc.month, utc.day, utc.hour + utc.minute/60 + utc.second/3600)
    _, angles = swe.houses_ex(jd, lat, lon, b'W', swe.FLG_SIDEREAL)
    rising = int(angles[0] // 30)

    def point(x):
        x %= 360
        sign = int(x // 30)
        return dict(longitude=x, sign=SIGNS[sign], degree=x % 30,
                    house=(sign - rising) % 12 + 1, nakshatra=STARS[int(x * 27 / 360)])

    flags = swe.FLG_MOSEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED
    planets = []
    for name, body in BODIES.items():
        pos, _ = swe.calc_ut(jd, body, flags)
        planets.append(dict(name=name, retrograde=pos[3] < 0, **point(pos[0])))
        if name == 'Rahu':
            planets.append(dict(name='Ketu', retrograde=pos[3] < 0, **point(pos[0]+180)))
    houses = [dict(number=i+1, sign=SIGNS[(rising+i)%12], cusp=((rising+i)%12)*30)
              for i in range(12)]
    return dict(ascendant=point(angles[0]), mc=point(angles[1]), planets=planets, houses=houses)
