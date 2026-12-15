import geonamescache
import unicodedata


def normalize(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text.casefold())
                   if not unicodedata.combining(c)).strip()


def load():
    geo = geonamescache.GeonamesCache()
    countries = geo.get_countries()
    for city in sorted(geo.get_cities().values(), key=lambda c: -c['population']):
        if not city["timezone"]:
            continue
        country = countries[city['countrycode']]['name']
        name = city['name'] + ', ' + country
        lat, lon = city['latitude'], city['longitude']
        if name == 'Mumbai, India':
            lat, lon = 19.0760, 72.8777  # city centre specified in the brief
        yield normalize(name), dict(id=str(city['geonameid']), name=name,
                                    lat=lat, lon=lon, timezone=city['timezone'])


CITIES = list(load())
BY_ID = {city['id']: city for _, city in CITIES}


def search(query):
    prefix = normalize(query)
    if not 2 <= len(prefix) <= 120:
        return []
    return [city for name, city in CITIES if name.startswith(prefix)][:8]


def resolve(place):
    if isinstance(place, str):
        if place in BY_ID:
            return BY_ID[place]
        key = normalize(place)
        matches = [city for name, city in CITIES
                   if key in (name, name.split(',')[0])]
        if len(matches) == 1:
            return matches[0]
    raise ValueError('place', 'Select a city from the suggestions.')
