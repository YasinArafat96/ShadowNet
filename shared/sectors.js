// Cities where an operative can be posted: [latitude, longitude].
const ALL = {
  Dhaka: [23.8, 90.4], Istanbul: [41, 29], Lisbon: [38.7, -9.1], Reykjavik: [64.1, -21.9], Nairobi: [-1.3, 36.8], Singapore: [1.35, 103.8], Tokyo: [35.7, 139.7], Vancouver: [49.3, -123.1], Bogota: [4.7, -74.1], Sydney: [-33.9, 151.2], Berlin: [52.5, 13.4], Cairo: [30, 31.2],
  London: [51.5, -0.1], Paris: [48.9, 2.4], Madrid: [40.4, -3.7], Rome: [41.9, 12.5], Moscow: [55.8, 37.6], Vienna: [48.2, 16.4], Stockholm: [59.3, 18.1], Athens: [38, 23.7], Amsterdam: [52.4, 4.9],
  'New York': [40.7, -74], Washington: [38.9, -77], 'Los Angeles': [34.1, -118.2], 'San Francisco': [37.8, -122.4], Chicago: [41.9, -87.6], Miami: [25.8, -80.2], Toronto: [43.7, -79.4], 'Mexico City': [19.4, -99.1],
  'Rio de Janeiro': [-22.9, -43.2], 'São Paulo': [-23.6, -46.6], 'Buenos Aires': [-34.6, -58.4], Lima: [-12, -77], Santiago: [-33.4, -70.7],
  Lagos: [6.5, 3.4], Johannesburg: [-26.2, 28], 'Cape Town': [-33.9, 18.4], Casablanca: [33.6, -7.6], 'Addis Ababa': [9, 38.7],
  Dubai: [25.2, 55.3], Riyadh: [24.7, 46.7], Tehran: [35.7, 51.4], Karachi: [24.9, 67], Delhi: [28.6, 77.2], Mumbai: [19.1, 72.9], Kolkata: [22.6, 88.4], Kathmandu: [27.7, 85.3], Colombo: [6.9, 79.9],
  Beijing: [39.9, 116.4], Shanghai: [31.2, 121.5], 'Hong Kong': [22.3, 114.2], Seoul: [37.6, 127], Bangkok: [13.8, 100.5], Jakarta: [-6.2, 106.8], Manila: [14.6, 121], Hanoi: [21, 105.8], 'Kuala Lumpur': [3.1, 101.7], Melbourne: [-37.8, 145], Auckland: [-36.8, 174.8],
};
export const SECTORS = Object.fromEntries(Object.entries(ALL).sort(([a], [b]) => a.localeCompare(b)));
