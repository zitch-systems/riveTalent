// How dark it is at each place we show a photo of, from the height of the sun.
// London is dark at 5 pm in December and light at 9 pm in June, so the clock
// alone cannot choose between a day photo and a night one.

/** Latitude and longitude of the photographed place, by its time zone. */
export const SUN_AT: Record<string, readonly [number, number]> = {
  'Africa/Abidjan': [5.3, -4], 'Africa/Accra': [5.6, -0.2], 'Africa/Addis_Ababa': [9, 38.7], 'Africa/Algiers': [36.8, 3.1],
  'Africa/Cairo': [30, 31.2], 'Africa/Casablanca': [33.6, -7.6], 'Africa/Dakar': [14.7, -17.4], 'Africa/Dar_es_Salaam': [-6.8, 39.3],
  'Africa/Douala': [3.9, 11.5], 'Africa/Gaborone': [-24.7, 25.9], 'Africa/Harare': [-17.8, 31], 'Africa/Johannesburg': [-33.9, 18.4],
  'Africa/Kampala': [0.3, 32.6], 'Africa/Kigali': [-1.9, 30.1], 'Africa/Lagos': [6.5, 3.4], 'Africa/Lusaka': [-17.9, 25.9],
  'Africa/Nairobi': [-1.3, 36.8], 'Africa/Tunis': [36.9, 10.3],
  'America/Argentina/Buenos_Aires': [-34.6, -58.4], 'America/Los_Angeles': [37.8, -122.4], 'America/Mexico_City': [19.4, -99.1],
  'America/New_York': [40.7, -74], 'America/Sao_Paulo': [-23.6, -46.6], 'America/Toronto': [43.7, -79.4],
  'Asia/Dubai': [25.2, 55.3], 'Asia/Karachi': [24.9, 67], 'Asia/Kolkata': [19.1, 72.9], 'Asia/Manila': [14.6, 121], 'Asia/Singapore': [1.3, 103.8],
  'Europe/Amsterdam': [52.4, 4.9], 'Europe/Berlin': [52.5, 13.4], 'Europe/London': [51.5, -0.1],
  'Indian/Mauritius': [-20.2, 57.5],
};

const RAD = Math.PI / 180;

/** Degrees the sun stands above the horizon (the low-precision almanac formula). */
export function sunHeight(latitude: number, longitude: number, at: Date): number {
  const days = at.getTime() / 86_400_000 - 10_957.5; // since noon UTC on 1 January 2000
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const along = (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(along));
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(along), Math.cos(along));
  const hourAngle = (280.46062 + 360.98564737 * days + longitude) * RAD - rightAscension;
  return Math.asin(
    Math.sin(latitude * RAD) * Math.sin(declination)
    + Math.cos(latitude * RAD) * Math.cos(declination) * Math.cos(hourAngle),
  ) / RAD;
}

/**
 * 0 in daylight and 1 at night, passing one half shortly after sunset, when
 * the lights come on. Undefined for a zone we have no photo of.
 */
export function darkness(timeZone: string, at: Date): number | undefined {
  const place = SUN_AT[timeZone];
  return place && Math.min(1, Math.max(0, (4 - sunHeight(...place, at)) / 12));
}
