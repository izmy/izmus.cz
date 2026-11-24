import test from 'node:test';
import assert from 'node:assert/strict';
import { getRouteData, routeId } from '../src/lib/route-data.ts';

const point = (lat, time, extra = '') => `<trkpt lat="${lat}" lon="15"><ele>230</ele>${time ? `<time>${time}</time>` : ''}${extra}</trkpt>`;
const wrap = (content) => `<gpx xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v2">${content}</gpx>`;

test('reads name, sport and aligned sensor data from an arbitrary GPX', () => {
  const source = wrap(`<trk><name>Nový závod</name><type>running</type><trkseg>${point(50, '2026-01-01T12:00:00Z')}${point(50.001, '2026-01-01T12:01:00Z', '<extensions><gpxtpx:hr>150</gpxtpx:hr></extensions>')}</trkseg></trk>`);
  const result = getRouteData(source);
  assert.equal(result.title, 'Nový závod');
  assert.equal(result.sport, 'running');
  assert.equal(result.duration, '0:01:00');
  assert.deepEqual(result.payload.times, [0, 60000]);
  assert.deepEqual(result.payload.hearts, [null, 150]);
  assert.equal(result.id, routeId(source));
});

test('does not connect separate tracks or shift samples after discarded points', () => {
  const result = getRouteData(wrap(`<trk><trkseg>${point(50)}${point(50.001)}</trkseg><trkseg><trkpt lat="invalid" lon="15"/>${point(51)}${point(51.001)}</trkseg></trk>`));
  assert.equal(result.payload.route.geometry.coordinates.length, 2);
  assert.equal(result.payload.times.length, 4);
  assert.equal(result.payload.hearts.length, 4);
  assert.equal(result.duration, '—');
  assert.ok(result.kilometres > 0.2 && result.kilometres < 0.3);
});

test('supports route-only GPX without time, height, sport or sensors', () => {
  const result = getRouteData(wrap('<rte><rtept lat="50" lon="15"/><rtept lat="50.001" lon="15"/></rte>'));
  assert.equal(result.title, 'Trasa aktivity');
  assert.equal(result.sport, 'other');
  assert.equal(result.elevationGain, null);
  assert.equal(result.averageHeart, null);
  assert.deepEqual(result.payload.times, [null, null]);
  assert.ok(result.kilometres > 0);
});

test('content hashes avoid collisions between different routes and change with GPX content', () => {
  assert.equal(routeId('same'), routeId('same'));
  assert.notEqual(routeId('route A'), routeId('route B'));
});

test('activity exports retain sport, declared ascent and sample alignment', () => {
  for (const [sport, ascent] of [['running', 148], ['cycling', 700], ['swimming', null]]) {
    const sensor = '<extensions><gpxtpx:hr>150</gpxtpx:hr></extensions>';
    const source = wrap(`<trk><type>${sport}</type><desc>Elevation gain ${ascent ?? 20} m</desc><trkseg>${point(50, '2026-01-01T12:00:00Z', sensor)}${point(50.001, '2026-01-01T12:00:20Z', sensor)}</trkseg></trk>`);
    const data = getRouteData(source);
    assert.equal(data.sport, sport);
    assert.equal(data.elevationGain, ascent);
    const count = data.payload.route.geometry.coordinates.flat().length;
    assert.equal(data.payload.times.length, count);
    assert.equal(data.payload.hearts.length, count);
    assert.ok(data.averageHeart > 0);
  }
});
