import unittest
from app import app
from chart import calculate, to_utc


class ChartTests(unittest.TestCase):
    def setUp(self):
        self.utc = to_utc('1990-08-15', '14:30', 'Asia/Kolkata')
        self.chart = calculate(self.utc, 19.076, 72.8777)

    def test_angles(self):
        self.assertEqual(self.utc.isoformat(), '1990-08-15T09:00:00+00:00')
        self.assertEqual(self.chart['ascendant']['sign'], 'Scorpio')
        self.assertAlmostEqual(self.chart['ascendant']['longitude'], 230.732, delta=.01)
        self.assertAlmostEqual(self.chart['mc']['longitude'], 146.900, delta=.01)

    def test_luminaries(self):
        sun, moon = self.chart['planets'][:2]
        self.assertAlmostEqual(sun['longitude'], 118.555, delta=.01)
        self.assertAlmostEqual(moon['longitude'], 51.307, delta=.01)
        self.assertEqual((moon['nakshatra'], moon['house']), ('Rohini', 7))

    def test_nodes_and_cusps(self):
        north, south = self.chart['planets'][-2:]
        self.assertAlmostEqual(abs(north['longitude'] - south['longitude']), 180)
        self.assertEqual([h['cusp'] for h in self.chart['houses']],
                         [(210 + 30*i) % 360 for i in range(12)])

    def test_dst(self):
        with self.assertRaises(ValueError):
            to_utc('2024-03-10', '02:30', 'America/New_York')
        self.assertEqual(to_utc('2024-11-03', '01:30', 'America/New_York').hour, 5)

    def test_api(self):
        client = app.test_client()
        city = client.get('/api/places?q=Mumb').json[0]
        data = dict(dob='1990-08-15', unknown=True, place=city['id'])
        result = client.post('/api/chart', json=data).json
        self.assertEqual(result['tob'], '12:00')
        self.assertEqual(result['ingredients']['Moon'], 'White rice')
        for invalid in [dict(dob='1900-02-29'), dict(place='?'), dict(unknown=False, tob='24:00')]:
            response = client.post('/api/chart', json={**data, **invalid})
            self.assertEqual(response.status_code, 422)
