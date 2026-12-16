const GEOCODE_URL = 'https://geocode.googleapis.com/v4beta/geocode/address/';
const ROUTES_URL = 'https://routes.googleapis.com/directions/v2:computeRoutes';

function apiKey() {
  if (!process.env.GOOGLE_MAPS_API_KEY) throw new Error('GOOGLE_MAPS_API_KEY is not configured on the server.');
  return process.env.GOOGLE_MAPS_API_KEY;
}

async function request(fetchImpl, url, options = {}) {
  const response = await fetchImpl(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message || `Google Maps request failed (${response.status}).`);
  return body;
}

async function geocodeAddress(address, { fetchImpl = global.fetch } = {}) {
  if (!address || !String(address).trim()) throw new Error('An origin and destination address are required.');
  if (typeof fetchImpl !== 'function') throw new Error('This Node version needs a fetch implementation.');
  const url = `${GEOCODE_URL}${encodeURIComponent(address)}?key=${encodeURIComponent(apiKey())}`;
  const body = await request(fetchImpl, url, { headers: { 'X-Goog-FieldMask': 'geocodingResults.location,geocodingResults.formattedAddress,geocodingResults.placeId' } });
  const result = body.geocodingResults?.[0];
  if (!result?.location) throw new Error(`Address not found: ${address}`);
  return { address: result.formattedAddress || address, placeId: result.placeId || null, latitude: result.location.latitude, longitude: result.location.longitude };
}

function waypoint(point) { return { location: { latLng: { latitude: point.latitude, longitude: point.longitude } } }; }
function modeToGoogle(mode) { return ({ drive: 'DRIVE', walk: 'WALK', bicycle: 'BICYCLE', transit: 'TRANSIT' })[mode] || 'DRIVE'; }

async function computeGroundRoute({ origin, destination, mode = 'transit', departureTime }, { fetchImpl = global.fetch } = {}) {
  const body = await request(fetchImpl, ROUTES_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey(),
      'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.legs.duration,routes.legs.distanceMeters,routes.legs.steps.travelMode,routes.legs.steps.transitDetails'
    },
    body: JSON.stringify({ origin: waypoint(origin), destination: waypoint(destination), travelMode: modeToGoogle(mode), routingPreference: mode === 'drive' ? 'TRAFFIC_AWARE' : undefined, departureTime: departureTime ? new Date(departureTime).toISOString() : undefined, computeAlternativeRoutes: true, languageCode: 'en' })
  });
  return (body.routes || []).map((route, index) => ({
    id: `google-${mode}-${index + 1}`, provider: 'Google Maps Routes API', mode,
    durationSeconds: Number(String(route.duration || '0s').replace('s', '')), distanceMeters: route.distanceMeters || 0,
    legs: (route.legs || []).map(leg => ({ durationSeconds: Number(String(leg.duration || '0s').replace('s', '')), distanceMeters: leg.distanceMeters || 0, steps: (leg.steps || []).map(step => ({ mode: step.travelMode, transit: step.transitDetails || null })) }))
  }));
}

module.exports = { geocodeAddress, computeGroundRoute };
