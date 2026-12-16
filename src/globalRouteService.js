const { computeGroundRoute, geocodeAddress } = require('./googleMaps');
const minutes = seconds => Math.ceil(seconds / 60);

async function searchGlobalRoutes(input, deps = {}) {
  const { originAddress, destinationAddress, departureTime, modes = ['transit', 'drive', 'walk'] } = input;
  if (!originAddress || !destinationAddress) return { error: 'originAddress and destinationAddress are required.', routes: [] };
  const [origin, destination] = await Promise.all([geocodeAddress(originAddress, deps), geocodeAddress(destinationAddress, deps)]);
  const options = await Promise.all(modes.map(async mode => {
    const alternatives = await computeGroundRoute({ origin, destination, mode, departureTime }, deps);
    return alternatives.map(route => ({ ...route, origin: origin.address, destination: destination.address, durationMinutes: minutes(route.durationSeconds), price: null, bookingUrl: null, dataStatus: 'live ground route; fare and ticketing require a regional transport provider' }));
  }));
  return { origin, destination, routes: options.flat().sort((a, b) => a.durationMinutes - b.durationMinutes), limitations: ['Google Maps supplies global ground-route geometry and duration.', 'Live international flight, rail and bus fares require licensed provider adapters; they are intentionally not fabricated.'] };
}
module.exports = { searchGlobalRoutes };
