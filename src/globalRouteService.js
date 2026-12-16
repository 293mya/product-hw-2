const { computeGroundRoute, geocodeAddress } = require('./openMapProviders');
const minutes = seconds => Math.ceil(seconds / 60);

async function searchGlobalRoutes(input, deps = {}) {
  const { originAddress, destinationAddress, modes = ['drive', 'walk', 'bicycle'] } = input;
  if (!originAddress || !destinationAddress) return { error: 'originAddress and destinationAddress are required.', routes: [] };
  // Serial geocoding intentionally respects the public Nominatim 1 request/sec policy.
  const origin = await geocodeAddress(originAddress, deps);
  const destination = await geocodeAddress(destinationAddress, deps);
  const options = await Promise.all(modes.map(async mode => {
    const alternatives = await computeGroundRoute({ origin, destination, mode }, deps);
    return alternatives.map(route => ({ ...route, origin: origin.address, destination: destination.address, durationMinutes: minutes(route.durationSeconds), price: null, bookingUrl: null, dataStatus: 'live ground route; fare and ticketing require a regional transport provider' }));
  }));
  return { origin, destination, routes: options.flat().sort((a, b) => a.durationMinutes - b.durationMinutes), limitations: ['OpenStreetMap / Valhalla supplies global driving, walking and cycling routes.', 'Public-transit schedules need region-specific GTFS data via OpenTripPlanner.', 'Live international flight, rail and bus fares require licensed provider adapters; they are intentionally not fabricated.'] };
}
module.exports = { searchGlobalRoutes };
