/** Airports for the runway diagram and as quick picks for flights. `radius`: half the map width in km. */
export interface Airport { id: string; code: string; name: string; city: string; lat: number; lon: number; radius: number }

export const AIRPORTS: Airport[] = [
  { id: 'ams', code: 'AMS', name: 'Amsterdam Airport Schiphol', city: 'Amsterdam', lat: 52.3105, lon: 4.7683, radius: 4.6 },
  { id: 'bru', code: 'BRU', name: 'Brussels Airport', city: 'Brussels', lat: 50.9010, lon: 4.4856, radius: 2.8 },
  { id: 'ein', code: 'EIN', name: 'Eindhoven Airport', city: 'Eindhoven', lat: 51.4500, lon: 5.3745, radius: 2.2 },
  { id: 'lhr', code: 'LHR', name: 'London Heathrow', city: 'London', lat: 51.4700, lon: -0.4543, radius: 3.4 },
  { id: 'cdg', code: 'CDG', name: 'Paris Charles de Gaulle', city: 'Paris', lat: 49.0097, lon: 2.5479, radius: 4.2 },
  { id: 'fra', code: 'FRA', name: 'Frankfurt Airport', city: 'Frankfurt', lat: 50.0379, lon: 8.5622, radius: 3.8 },
  { id: 'muc', code: 'MUC', name: 'Munich Airport', city: 'Munich', lat: 48.3537, lon: 11.7750, radius: 4 },
  { id: 'zrh', code: 'ZRH', name: 'Zurich Airport', city: 'Zurich', lat: 47.4582, lon: 8.5555, radius: 2.6 },
  { id: 'jfk', code: 'JFK', name: 'John F. Kennedy International', city: 'New York', lat: 40.6413, lon: -73.7781, radius: 3.6 },
  { id: 'ord', code: 'ORD', name: "Chicago O'Hare", city: 'Chicago', lat: 41.9786, lon: -87.9048, radius: 4 },
  { id: 'atl', code: 'ATL', name: 'Hartsfield–Jackson Atlanta', city: 'Atlanta', lat: 33.6407, lon: -84.4277, radius: 3.8 },
  { id: 'lax', code: 'LAX', name: 'Los Angeles International', city: 'Los Angeles', lat: 33.9416, lon: -118.4085, radius: 3 },
  { id: 'sfo', code: 'SFO', name: 'San Francisco International', city: 'San Francisco', lat: 37.6213, lon: -122.3790, radius: 3 },
  { id: 'den', code: 'DEN', name: 'Denver International', city: 'Denver', lat: 39.8561, lon: -104.6737, radius: 6.5 },
  { id: 'dxb', code: 'DXB', name: 'Dubai International', city: 'Dubai', lat: 25.2532, lon: 55.3657, radius: 3.6 },
  { id: 'sin', code: 'SIN', name: 'Singapore Changi', city: 'Singapore', lat: 1.3644, lon: 103.9915, radius: 3.8 },
  { id: 'hnd', code: 'HND', name: 'Tokyo Haneda', city: 'Tokyo', lat: 35.5494, lon: 139.7798, radius: 3.4 },
  { id: 'hkg', code: 'HKG', name: 'Hong Kong International', city: 'Hong Kong', lat: 22.3080, lon: 113.9185, radius: 3.6 },
  { id: 'syd', code: 'SYD', name: 'Sydney Kingsford Smith', city: 'Sydney', lat: -33.9399, lon: 151.1753, radius: 3 },
]
