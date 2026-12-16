const { evaluateEntryRules, minutesToText, paretoRoutes } = require('./routeEngine');
const { demoNetwork, places } = require('./demoNetwork');

function endpointFor(city) {
  if (city === 'SAO_PAULO') return 'HOME_SP';
  if (city === 'SANTIAGO') return 'HOTEL_SCL';
  return places[city]?.hub;
}

function formatRoute(route) {
  return {
    id: route.signature,
    label: route.objective,
    totalPrice: route.totalPrice,
    durationMinutes: route.durationMinutes,
    departureTime: minutesToText(route.departureTime),
    arrivalTime: minutesToText(route.arrivalTime),
    legs: route.legs.map(leg => ({
      id: leg.id,
      mode: leg.mode,
      from: leg.from,
      to: leg.to,
      provider: leg.provider,
      bookingUrl: leg.bookingUrl || null,
      price: leg.price,
      durationMinutes: leg.durationMinutes,
      departureTime: minutesToText(leg.departureTime),
      arrivalTime: minutesToText(leg.arrivalTime),
      waitMinutes: leg.waitMinutes
    }))
  };
}

function searchRoutes(input) {
  const { origin, destination, departureTime = 8 * 60, citizenship, passportExpiryDays, hasTravelInsurance } = input;
  if (!places[origin] || !places[destination]) {
    return { error: 'origin and destination must be supported demo cities', routes: [] };
  }
  if (origin === destination) return { error: 'origin and destination must be different', routes: [] };

  const routes = paretoRoutes(demoNetwork(), {
    origin: endpointFor(origin),
    destination: endpointFor(destination),
    departureTime
  }).map(formatRoute);

  return {
    origin,
    destination,
    routes,
    warnings: evaluateEntryRules({
      destinationCountry: places[destination].country,
      citizenship,
      passportExpiryDays,
      hasTravelInsurance
    }),
    dataStatus: 'demo schedule — replace demoNetwork adapters with live provider data in production'
  };
}

module.exports = { searchRoutes };
