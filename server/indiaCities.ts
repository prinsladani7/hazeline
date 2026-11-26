import type { LocationTarget } from '../shared/types.js';

export const INDIA_WATCHLIST_CITIES: LocationTarget[] = [
  {
    name: 'New Delhi',
    country: 'India',
    admin1: 'Delhi',
    latitude: 28.6139,
    longitude: 77.209,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Mumbai',
    country: 'India',
    admin1: 'Maharashtra',
    latitude: 19.076,
    longitude: 72.8777,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Bengaluru',
    country: 'India',
    admin1: 'Karnataka',
    latitude: 12.9716,
    longitude: 77.5946,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Lucknow',
    country: 'India',
    admin1: 'Uttar Pradesh',
    latitude: 26.8467,
    longitude: 80.9462,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Patna',
    country: 'India',
    admin1: 'Bihar',
    latitude: 25.5941,
    longitude: 85.1376,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Ahmedabad',
    country: 'India',
    admin1: 'Gujarat',
    latitude: 23.0225,
    longitude: 72.5714,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Kolkata',
    country: 'India',
    admin1: 'West Bengal',
    latitude: 22.5726,
    longitude: 88.3639,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Jaipur',
    country: 'India',
    admin1: 'Rajasthan',
    latitude: 26.9124,
    longitude: 75.7873,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Hyderabad',
    country: 'India',
    admin1: 'Telangana',
    latitude: 17.385,
    longitude: 78.4867,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Chennai',
    country: 'India',
    admin1: 'Tamil Nadu',
    latitude: 13.0827,
    longitude: 80.2707,
    timezone: 'Asia/Kolkata',
  },
];

export const INDIA_EXTENDED_CITIES: LocationTarget[] = [
  ...INDIA_WATCHLIST_CITIES,
  {
    name: 'Gurugram',
    country: 'India',
    admin1: 'Haryana',
    latitude: 28.4595,
    longitude: 77.0266,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Noida',
    country: 'India',
    admin1: 'Uttar Pradesh',
    latitude: 28.5355,
    longitude: 77.391,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Kanpur',
    country: 'India',
    admin1: 'Uttar Pradesh',
    latitude: 26.4499,
    longitude: 80.3319,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Surat',
    country: 'India',
    admin1: 'Gujarat',
    latitude: 21.1702,
    longitude: 72.8311,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Pune',
    country: 'India',
    admin1: 'Maharashtra',
    latitude: 18.5204,
    longitude: 73.8567,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Chandigarh',
    country: 'India',
    admin1: 'Chandigarh',
    latitude: 30.7333,
    longitude: 76.7794,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Amritsar',
    country: 'India',
    admin1: 'Punjab',
    latitude: 31.634,
    longitude: 74.8723,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Ludhiana',
    country: 'India',
    admin1: 'Punjab',
    latitude: 30.901,
    longitude: 75.8573,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Varanasi',
    country: 'India',
    admin1: 'Uttar Pradesh',
    latitude: 25.3176,
    longitude: 82.9739,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Bhopal',
    country: 'India',
    admin1: 'Madhya Pradesh',
    latitude: 23.2599,
    longitude: 77.4126,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Indore',
    country: 'India',
    admin1: 'Madhya Pradesh',
    latitude: 22.7196,
    longitude: 75.8577,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Nagpur',
    country: 'India',
    admin1: 'Maharashtra',
    latitude: 21.1458,
    longitude: 79.0882,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Rajkot',
    country: 'India',
    admin1: 'Gujarat',
    latitude: 22.3039,
    longitude: 70.8022,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Vadodara',
    country: 'India',
    admin1: 'Gujarat',
    latitude: 22.3072,
    longitude: 73.1812,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Guwahati',
    country: 'India',
    admin1: 'Assam',
    latitude: 26.1445,
    longitude: 91.7362,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Kochi',
    country: 'India',
    admin1: 'Kerala',
    latitude: 9.9312,
    longitude: 76.2673,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Bhubaneswar',
    country: 'India',
    admin1: 'Odisha',
    latitude: 20.2961,
    longitude: 85.8245,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Srinagar',
    country: 'India',
    admin1: 'Jammu and Kashmir',
    latitude: 34.0837,
    longitude: 74.7973,
    timezone: 'Asia/Kolkata',
  },
  {
    name: 'Dehradun',
    country: 'India',
    admin1: 'Uttarakhand',
    latitude: 30.3165,
    longitude: 78.0322,
    timezone: 'Asia/Kolkata',
  },
];

export function isWithinIndiaBounds(lat: number, lon: number): boolean {
  return lat >= 6.4 && lat <= 37.6 && lon >= 68.0 && lon <= 97.5;
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestIndianCity(
  lat: number,
  lon: number,
): { city: LocationTarget; distanceKm: number } {
  let best = INDIA_EXTENDED_CITIES[0]!;
  let bestDist = Infinity;
  for (const city of INDIA_EXTENDED_CITIES) {
    const dist = haversineKm(lat, lon, city.latitude, city.longitude);
    if (dist < bestDist) {
      bestDist = dist;
      best = city;
    }
  }
  return { city: best, distanceKm: Math.round(bestDist) };
}

