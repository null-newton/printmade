/** Ready-made peaks and parks: the shop's pre-designed contour posters. Heights in metres. */
export interface Summit {
  id: string
  name: string
  country: { en: string; nl: string }
  kind: 'peak' | 'park'
  lat: number
  lon: number
  /** half the map width, km */
  radius: number
  /** summit height for peaks */
  height?: number
}

const c = (en: string, nl = en) => ({ en, nl })

export const SUMMITS: Summit[] = [
  { id: 'matterhorn', name: 'Matterhorn', country: c('Switzerland · Italy', 'Zwitserland · Italië'), kind: 'peak', lat: 45.9763, lon: 7.6586, radius: 6, height: 4478 },
  { id: 'mont-blanc', name: 'Mont Blanc', country: c('France · Italy', 'Frankrijk · Italië'), kind: 'peak', lat: 45.8326, lon: 6.8652, radius: 10, height: 4806 },
  { id: 'eiger', name: 'Eiger', country: c('Switzerland', 'Zwitserland'), kind: 'peak', lat: 46.5776, lon: 8.0053, radius: 7, height: 3967 },
  { id: 'grossglockner', name: 'Grossglockner', country: c('Austria', 'Oostenrijk'), kind: 'peak', lat: 47.0742, lon: 12.6947, radius: 8, height: 3798 },
  { id: 'zugspitze', name: 'Zugspitze', country: c('Germany · Austria', 'Duitsland · Oostenrijk'), kind: 'peak', lat: 47.4211, lon: 10.9853, radius: 8, height: 2962 },
  { id: 'triglav', name: 'Triglav', country: c('Slovenia', 'Slovenië'), kind: 'peak', lat: 46.3783, lon: 13.8369, radius: 7, height: 2864 },
  { id: 'ben-nevis', name: 'Ben Nevis', country: c('Scotland', 'Schotland'), kind: 'peak', lat: 56.7969, lon: -5.0036, radius: 7, height: 1345 },
  { id: 'etna', name: 'Etna', country: c('Sicily, Italy', 'Sicilië, Italië'), kind: 'peak', lat: 37.751, lon: 14.9934, radius: 16, height: 3357 },
  { id: 'teide', name: 'Teide', country: c('Tenerife, Spain', 'Tenerife, Spanje'), kind: 'peak', lat: 28.2724, lon: -16.6425, radius: 12, height: 3715 },
  { id: 'kilimanjaro', name: 'Kilimanjaro', country: c('Tanzania'), kind: 'peak', lat: -3.0674, lon: 37.3556, radius: 22, height: 5895 },
  { id: 'everest', name: 'Mount Everest', country: c('Nepal · China'), kind: 'peak', lat: 27.9881, lon: 86.925, radius: 12, height: 8849 },
  { id: 'k2', name: 'K2', country: c('Pakistan · China'), kind: 'peak', lat: 35.8825, lon: 76.5133, radius: 12, height: 8611 },
  { id: 'fuji', name: 'Mount Fuji', country: c('Japan'), kind: 'peak', lat: 35.3606, lon: 138.7274, radius: 14, height: 3776 },
  { id: 'denali', name: 'Denali', country: c('Alaska, United States', 'Alaska, Verenigde Staten'), kind: 'peak', lat: 63.0692, lon: -151.007, radius: 16, height: 6190 },
  { id: 'rainier', name: 'Mount Rainier', country: c('Washington, United States', 'Washington, Verenigde Staten'), kind: 'peak', lat: 46.8523, lon: -121.7603, radius: 14, height: 4392 },
  { id: 'aconcagua', name: 'Aconcagua', country: c('Argentina', 'Argentinië'), kind: 'peak', lat: -32.6532, lon: -70.0109, radius: 14, height: 6961 },
  { id: 'aoraki', name: 'Aoraki / Mount Cook', country: c('New Zealand', 'Nieuw-Zeeland'), kind: 'peak', lat: -43.595, lon: 170.1418, radius: 12, height: 3724 },
  { id: 'table-mountain', name: 'Table Mountain', country: c('Cape Town, South Africa', 'Kaapstad, Zuid-Afrika'), kind: 'peak', lat: -33.9628, lon: 18.4098, radius: 7, height: 1085 },

  { id: 'yosemite', name: 'Yosemite Valley', country: c('California, United States', 'Californië, Verenigde Staten'), kind: 'park', lat: 37.735, lon: -119.585, radius: 8 },
  { id: 'grand-canyon', name: 'Grand Canyon', country: c('Arizona, United States', 'Arizona, Verenigde Staten'), kind: 'park', lat: 36.098, lon: -112.11, radius: 16 },
  { id: 'zion', name: 'Zion', country: c('Utah, United States', 'Utah, Verenigde Staten'), kind: 'park', lat: 37.27, lon: -112.95, radius: 9 },
  { id: 'yellowstone', name: 'Yellowstone', country: c('Wyoming, United States', 'Wyoming, Verenigde Staten'), kind: 'park', lat: 44.45, lon: -110.6, radius: 45 },
  { id: 'glacier', name: 'Glacier', country: c('Montana, United States', 'Montana, Verenigde Staten'), kind: 'park', lat: 48.7, lon: -113.75, radius: 25 },
  { id: 'banff', name: 'Banff & Lake Louise', country: c('Alberta, Canada'), kind: 'park', lat: 51.38, lon: -116.15, radius: 18 },
  { id: 'torres-del-paine', name: 'Torres del Paine', country: c('Patagonia, Chile', 'Patagonië, Chili'), kind: 'park', lat: -50.98, lon: -73.0, radius: 22 },
  { id: 'dolomites', name: 'Tre Cime di Lavaredo', country: c('Dolomites, Italy', 'Dolomieten, Italië'), kind: 'park', lat: 46.6186, lon: 12.3027, radius: 6 },
  { id: 'lake-district', name: 'Lake District', country: c('England'), kind: 'park', lat: 54.47, lon: -3.09, radius: 18 },
  { id: 'eryri', name: 'Eryri (Snowdonia)', country: c('Wales'), kind: 'park', lat: 53.0685, lon: -4.0763, radius: 9 },
]
