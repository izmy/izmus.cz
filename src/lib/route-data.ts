import { createHash } from 'node:crypto';
import { DOMParser } from '@xmldom/xmldom';

type XmlElement = NonNullable<ReturnType<DOMParser['parseFromString']>['documentElement']>;
export type RouteSport = 'running' | 'cycling' | 'swimming' | 'other';

function childText(element: XmlElement, name: string): string {
  return Array.from(element.childNodes).find((node) => node.nodeType === 1 && node.localName === name)?.textContent?.trim() ?? '';
}

export function routeId(gpx: string): string {
  return createHash('sha256').update(gpx).digest('hex').slice(0, 20);
}

function detectSport(type: string): RouteSport {
  if (/^(running|run|trailrunning|trail running)$/i.test(type)) return 'running';
  if (/^(cycling|biking|bike|bicycle|road cycling|mountain biking)$/i.test(type)) return 'cycling';
  if (/^(swimming|swim|open water swimming)$/i.test(type)) return 'swimming';
  return 'other';
}

function prepareRoute(gpx: string) {
  const document = new DOMParser().parseFromString(gpx, 'text/xml');
  const tracks = Array.from(document.getElementsByTagNameNS('*', 'trk'));
  const routes = Array.from(document.getElementsByTagNameNS('*', 'rte'));
  const activity = tracks[0] ?? routes[0];
  const title = activity ? childText(activity, 'name') || 'Trasa aktivity' : 'Trasa aktivity';
  const sport = detectSport(activity ? childText(activity, 'type') : '');
  const groups = [
    ...Array.from(document.getElementsByTagNameNS('*', 'trkseg')).map((segment) => Array.from(segment.getElementsByTagNameNS('*', 'trkpt'))),
    ...routes.map((route) => Array.from(route.getElementsByTagNameNS('*', 'rtept'))),
  ];
  // Keep coordinates and sensor samples aligned, including missing timestamps/heart rate.
  const segments = groups.map((group) => group.map((point) => {
    const lat = Number(point.getAttribute('lat') ?? NaN), lon = Number(point.getAttribute('lon') ?? NaN);
    const elevation = childText(point, 'ele');
    const coordinates = [lon, lat];
    if (elevation && Number.isFinite(Number(elevation))) coordinates.push(Number(elevation));
    const heart = Number(point.getElementsByTagNameNS('*', 'hr')[0]?.textContent ?? NaN);
    return { coordinates, time: Date.parse(childText(point, 'time')), heart: heart > 0 && Number.isFinite(heart) ? heart : null };
  }).filter(({ coordinates: [lon, lat] }) => Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90))
    .filter((segment) => segment.length >= 2);
  if (!segments.length) throw new Error(`GPX neobsahuje platnou trasu: ${title}`);

  let kilometres = 0, heartTotal = 0, heartSeconds = 0, estimatedGain = 0;
  let hasElevation = false;
  for (const segment of segments) {
    let elevationAnchor: number | undefined;
    segment.forEach((sample, index) => {
      const elevation = sample.coordinates[2];
      if (Number.isFinite(elevation)) {
        hasElevation = true;
        if (elevationAnchor === undefined) elevationAnchor = elevation;
        // Ignore small elevation fluctuations rather than summing GPS noise.
        else if (Math.abs(elevation - elevationAnchor) >= 3) {
          estimatedGain += Math.max(0, elevation - elevationAnchor);
          elevationAnchor = elevation;
        }
      }
      if (!index) return;
      const previous = segment[index - 1], rad = Math.PI / 180;
      const [lon, lat] = sample.coordinates, [previousLon, previousLat] = previous.coordinates;
      const a = Math.sin((lat - previousLat) * rad / 2) ** 2
        + Math.cos(previousLat * rad) * Math.cos(lat * rad) * Math.sin((lon - previousLon) * rad / 2) ** 2;
      kilometres += 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
      const seconds = (sample.time - previous.time) / 1000;
      if (seconds > 0 && seconds <= 30 && previous.heart !== null && sample.heart !== null) {
        heartTotal += (previous.heart + sample.heart) / 2 * seconds;
        heartSeconds += seconds;
      }
    });
  }
  const samples = segments.flat();
  const validTimes = samples.every((sample, index) => Number.isFinite(sample.time) && (!index || sample.time >= samples[index - 1].time));
  const elapsed = validTimes ? Math.round((samples[samples.length - 1].time - samples[0].time) / 1000) : null;
  const duration = elapsed === null ? '—' : [Math.floor(elapsed / 3600), Math.floor(elapsed / 60) % 60, elapsed % 60]
    .map((part, index) => index ? String(part).padStart(2, '0') : String(part)).join(':');
  const paceSeconds = elapsed !== null && kilometres > 0 ? Math.round(elapsed / kilometres / (sport === 'swimming' ? 10 : 1)) : null;
  const averagePace = paceSeconds === null ? '—' : `${Math.floor(paceSeconds / 60)}:${String(paceSeconds % 60).padStart(2, '0')}`;
  const averageSpeed = elapsed && elapsed > 0 ? (kilometres / elapsed * 3600).toLocaleString('cs-CZ', { maximumFractionDigits: 1 }) : '—';
  const averageHeart = heartSeconds ? Math.round(heartTotal / heartSeconds) : null;
  // WorkoutGPX includes Apple Health ascent in the activity description.
  const ascentMatch = (activity ? childText(activity, 'desc') : '').match(/Elevation gain\s+([\d.]+)\s*m\b/i);
  const elevationGain = sport === 'swimming' ? null : ascentMatch ? Number(ascentMatch[1]) : hasElevation ? Math.round(estimatedGain) : null;
  const start = samples[0].time;
  const payload = {
    route: {
      type: 'Feature' as const, properties: {},
      geometry: { type: 'MultiLineString' as const, coordinates: segments.map((segment) => segment.map(({ coordinates }) =>
        coordinates.map((value, index) => Number(value.toFixed(index < 2 ? 6 : 1))))) },
    },
    times: samples.map(({ time }) => Number.isFinite(time) && Number.isFinite(start) ? time - start : null),
    hearts: samples.map(({ heart }) => heart),
  };
  return { id: routeId(gpx), title, sport, kilometres, duration, averagePace, averageSpeed, averageHeart, elevationGain, payload };
}

const cache = new Map<string, ReturnType<typeof prepareRoute>>();
export function getRouteData(gpx: string) {
  const id = routeId(gpx);
  let result = cache.get(id);
  if (!result) { result = prepareRoute(gpx); cache.set(id, result); }
  return result;
}
