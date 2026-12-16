const { evaluateEntryRules, minutesToText, paretoRoutes } = require('./routeEngine');
const { demoNetwork, places } = require('./demoNetwork');

function googleFlightsUrl(from, to, departureDate, travellers = 1) {
  const date = departureDate || new Date().toISOString().slice(0, 10);
  const query = `Flights from ${from} to ${to} on ${date} for ${travellers} traveller${travellers === 1 ? '' : 's'}`;
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(query)}`;
}

function endpointFor(city) { return places[city]?.home; }

function validDate(date) {
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`));
}

function formatRoute(route, { departureDate, travellers }) {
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
      bookingProvider: leg.bookingProvider || null,
      bookingUrl: leg.mode === 'flight' ? googleFlightsUrl(leg.from, leg.to, departureDate, travellers) : null,
      price: leg.price,
      durationMinutes: leg.durationMinutes,
      departureTime: minutesToText(leg.departureTime),
      arrivalTime: minutesToText(leg.arrivalTime),
      waitMinutes: leg.waitMinutes,
      connections: leg.connections || 0
    }))
  };
}

function searchRoutes(input) {
  const {
    origin, destination, departureDate, departureTime = 8 * 60, travellers = 1,
    citizenship, passportExpiryDays, hasTravelInsurance
  } = input;
  if (!places[origin] || !places[destination]) {
    return { error: 'origin and destination must be supported demo cities', routes: [] };
  }
  if (origin === destination) return { error: 'origin and destination must be different', routes: [] };
  if (departureDate && !validDate(departureDate)) return { error: 'departureDate must be YYYY-MM-DD', routes: [] };
  if (!Number.isInteger(travellers) || travellers < 1 || travellers > 4) return { error: 'travellers must be between 1 and 4', routes: [] };

  const routes = paretoRoutes(demoNetwork(), {
    origin: endpointFor(origin), destination: endpointFor(destination), departureTime
  }).map(route => formatRoute(route, { departureDate, travellers }));

  return {
    origin,
    destination,
    departureDate: departureDate || new Date().toISOString().slice(0, 10),
    travellers,
    routes,
    warnings: evaluateEntryRules({
      destinationCountry: places[destination].country,
      citizenship,
      passportExpiryDays,
      hasTravelInsurance
    }),
    coverage: {
      countries: ['Brazil', 'Argentina', 'India'],
      cities: Object.keys(places),
      groundRouting: 'Use /api/global-routes for any address-to-address walking, cycling, or driving route.'
    },
    dataStatus: 'Route structure uses a deterministic demo timetable. Each flight link opens Google Flights for the selected airports, date, and traveller count, where live availability and fares are shown.'
  };
}

module.exports = { googleFlightsUrl, searchRoutes, validDate };
