import json
from pathlib import Path
from flask import Flask, request, jsonify
from chart import calculate, to_utc
from places import search, resolve

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16384
ingredients = json.loads(Path(__file__).with_name('ingredients.json').read_text())


@app.get('/')
def index():
    return app.send_static_file('index.html')


@app.get('/api/places')
def places():
    return jsonify(search(request.args.get('q', '')))


@app.post('/api/chart')
def chart():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error='Expected a JSON object.'), 400
    unknown = data.get('unknown', False)
    if type(unknown) is not bool:
        return jsonify(error='Expected a boolean for unknown.'), 400
    tob = '12:00' if unknown else data.get('tob')
    try:
        place = resolve(data.get('place'))
        utc = to_utc(data.get('dob'), tob, place['timezone'])
    except ValueError as error:
        field, message = error.args
        return jsonify(field=field, error=message), 422
    return jsonify(place=place, utc=utc.isoformat(), dob=data['dob'], tob=tob,
                   unknown=unknown, ingredients=ingredients,
                   **calculate(utc, place['lat'], place['lon']))
