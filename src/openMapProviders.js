const DEFAULT_NOMINATIM = 'https://nominatim.openstreetmap.org';
const DEFAULT_VALHALLA = 'https://valhalla1.openstreetmap.de';
let nextGeocodeAt = 0;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function request(fetchImpl, url, options = {}) {
  const response = await fetchImpl(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || body.message || `Open map provider request failed (${response.status}).`);
  return body;
}

async function geocodeAddress(address, { fetchImpl = global.fetch, wait = sleep } = {}) {
  if (!address || !String(address).trim()) throw new Error('An origin and destination address are required.');
  if (typeof fetchImpl !== 'function') throw new Error('This Node version needs a fetch implementation.');

  // The public Nominatim instance allows at most one request per second per app.
  const delay = Math.max(0, nextGeocodeAt - Date.now());
  if (delay) await wait(delay);
  nextGeocodeAt = Date.now() + 1000;

  const base = (process.env.NOMINATIM_URL || DEFAULT_NOMINATIM).replace(/\/$/, '');
  const url = `${base}/search?format=jsonv2&limit=1&q=${encodeURIComponent(address)}`;
  const results = await request(fetchImpl, url, {
    headers: {
      'User-Agent': process.env.TRIPWISE_CLIENT_ID || 'tripwise-academic-prototype',
      'Accept-Language': 'en'
    }
  });
  const result = results[0];
  if (!result) throw new Error(`Address not found: ${address}`);
  return {
    address: result.display_name,
    osmType: result.osm_type,
    osmId: result.osm_id,
    latitude: Number(result.lat),
    longitude: Number(result.lon)
  };
}

const costing = { drive: 'auto', walk: 'pedestrian', bicycle: 'bicycle' };

async function computeGroundRoute({ origin, destination, mode = 'drive' }, { fetchImpl = global.fetch } = {}) {
  const selectedCosting = costing[mode];
  if (!selectedCosting) throw new Error(`Unsupported open-map mode: ${mode}.`);
  const base = (process.env.VALHALLA_URL || DEFAULT_VALHALLA).replace(/\/$/, '');
  const payload = {
    locations: [
      { lat: origin.latitude, lon: origin.longitude },
      { lat: destination.latitude, lon: destination.longitude }
    ],
    costing: selectedCosting,
    units: 'kilometers',
    alternates: 2,
    directions_options: { units: 'kilometers', language: 'en-US' }
  };
  const body = await request(fetchImpl, `${base}/route`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Client-Id': process.env.TRIPWISE_CLIENT_ID || 'tripwise-academic-prototype'
    },
    body: JSON.stringify(payload)
  });
  // Some public Valhalla deployments include empty alternate placeholders.
  // Only surface complete itineraries with a positive travel time.
  const trips = [body.trip, ...(body.alternates || [])]
    .filter(trip => Number(trip?.summary?.time) > 0);
  return trips.map((trip, index) => ({
    id: `valhalla-${mode}-${index + 1}`,
    provider: 'OpenStreetMap / Valhalla',
    mode,
    durationSeconds: Math.round(trip.summary?.time || 0),
    distanceMeters: Math.round((trip.summary?.length || 0) * 1000),
    legs: (trip.legs || []).map(leg => ({
      durationSeconds: Math.round(leg.summary?.time || 0),
      distanceMeters: Math.round((leg.summary?.length || 0) * 1000),
      steps: (leg.maneuvers || []).map(step => ({ mode, instruction: step.instruction, durationSeconds: Math.round(step.time || 0) }))
    }))
  }));
}

module.exports = { geocodeAddress, computeGroundRoute };
