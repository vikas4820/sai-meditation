# Sai Meditation · Vedic birth chart

[Download the narrated screen recording](https://raw.githubusercontent.com/vikas4820/sai-meditation/main/walkthrough.mp4) · 3½ minutes, synthesized voice

A local prototype with a South Indian SVG chart, planetary table, selectable sample ingredients and an expandable JSON response. The first page opens with the assignment’s Mumbai example. Edit the birth details, select a city suggestion and choose **Generate chart**. Select a planet in the table to change the ingredient.

## Run locally

Use Node.js 24 and npm. Tested with Node.js 24 on macOS.

```sh
git clone https://github.com/vikas4820/sai-meditation.git
cd sai-meditation
npm ci
npm test
npm start
```

Open http://127.0.0.1:5051. No API keys or external services are required after installation.

## Deploy on Vercel

[Import the GitHub repository into Vercel](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2Fvikas4820%2Fsai-meditation). Select the repository root and Express preset. Leave build and output overrides disabled. No environment variables are needed. Click **Deploy**.

Vercel serves `public/` and runs both API routes in one Node.js function. The native Swiss Ephemeris binding needs its Linux binary in the deployment. After deployment, open the production URL and confirm that the Mumbai chart shows Scorpio rising and Rohini for the Moon. Search for a second city and generate another chart to check both endpoints.

## Architecture

- The HTML, CSS and vanilla JavaScript in `public/` call the Node.js and Express API in `server.js`. The diagram and table use the same response.
- `places.js` searches city names by prefix using [GeoNames](https://www.geonames.org/) data from `cities.json`, a population-sorted subset exported from geonamescache 2.0.0 with empty timezones excluded (GeoNames attribution under CC BY 4.0). Suggestions include a stable ID, coordinates and IANA zone. Mumbai uses the city coordinates supplied in the task.
- `chart.js` uses the Temporal polyfill and Node’s IANA timezone rules for the birth date, including historical offsets and DST where available. A local time comparison rejects skipped times. A repeated hour uses its first occurrence. Unknown time defaults to local noon.
- Swiss Ephemeris via the native `sweph` binding provides sidereal angles, longitudes and speeds in one library. The built-in Moshier ephemeris works offline without separate data files. Lahiri matches the requested reference convention. Rahu is the mean ascending lunar node and Ketu is opposite. Negative longitude speed marks retrograde motion. Each whole house starts at 0° of its sign. The MC is calculated independently. Nakshatras divide the sidereal circle into 27 equal sectors starting at Ashwini.
- `ingredients.json` maps planet names to illustrative text. Restart Node.js after editing. For 100+ rules, use versioned records with planet, house and sign predicates, priority and text. Validate on load, index by planet, resolve ties by stable rule ID and test conflicting and missing matches. Return the resulting map through the existing API.

## API

```sh
curl 'http://127.0.0.1:5051/api/places?q=Mumb'
curl http://127.0.0.1:5051/api/chart -H 'Content-Type: application/json' \
  -d '{"dob":"1990-08-15","tob":"14:30","place":"Mumbai, India"}'
```

Place accepts a suggestion ID as a string or an unambiguous city name. Dates run from 1900 through the current year. Set `"unknown":true` to omit the time. The response includes UTC, place, ascendant, MC, planets, houses and ingredients. Longitudes are in degrees from Aries and degree values are within the sign. Invalid JSON returns 400 and invalid field values return 422.

## Reference check

15 August 1990 at 14:30 in Mumbai (19.0760 N, 72.8777 E) converts to 09:00 UTC.

| Point | Lahiri result | House |
|---|---|---|
| Ascendant | Scorpio 20.73° | 1 |
| MC | Leo 26.90° | 10 |
| Sun | Cancer 28.56° | 9 |
| Moon | Taurus 21.31° · Rohini | 7 |

The brief’s estimated Leo Sun and Cancer Moon disagree with Swiss Ephemeris at this instant. The regression tests use the library output with a 0.01° tolerance. They do not establish independent astronomical accuracy.

The project uses the final release of `sweph` (2.10.4) for Swiss Ephemeris 2 compatibility. npm marks it deprecated. A future migration to Swiss Ephemeris 3 should repeat the reference checks.

## Scope and limitations

Implemented the input, calculation, API, responsive chart, ingredient stub and tests. Deliberately skipped persistence and shareable IDs to prioritize calculation checks and the local end-to-end flow.

This prototype does not promise production-grade astrological accuracy. The two main limitations are

1. Offline coverage and city-centre precision. Small towns and alternate names can be absent, and historical timezone records can be incomplete.
2. Birth-time uncertainty. Noon is an estimate that can change the ascendant and houses substantially. Repeated hours have no manual second-occurrence selector.
