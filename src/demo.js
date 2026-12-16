const { createNetwork, minutesToText, paretoRoutes, evaluateEntryRules } = require('./routeEngine');

const network = createNetwork([
  { id: 'taxi-home-gru', from: 'HOME_SP', to: 'GRU', mode: 'taxi', onDemand: true, durationMinutes: 32, price: 3, provider: 'Local taxi' },
  { id: 'flight-gru-eze', from: 'GRU', to: 'EZE', mode: 'flight', departureMinutes: 10 * 60, durationMinutes: 185, price: 105, provider: 'Aviasales', bookingUrl: 'https://www.aviasales.com/' },
  { id: 'bus-gru-eze', from: 'GRU', to: 'EZE', mode: 'bus', departureMinutes: 9 * 60 + 30, durationMinutes: 2040, price: 75, provider: 'Bus operator' },
  { id: 'flight-eze-scl', from: 'EZE', to: 'SCL', mode: 'flight', departureMinutes: 14 * 60, durationMinutes: 130, price: 98, provider: 'Aviasales', bookingUrl: 'https://www.aviasales.com/' },
  { id: 'taxi-scl-hotel', from: 'SCL', to: 'HOTEL_SCL', mode: 'taxi', onDemand: true, durationMinutes: 24, price: 24, provider: 'Local taxi' }
]);

const routes = paretoRoutes(network, { origin: 'HOME_SP', destination: 'HOTEL_SCL', departureTime: 8 * 60 });
for (const route of routes) {
  console.log(`\n${route.objective}: €${route.totalPrice}, ${route.durationMinutes} min`);
  for (const leg of route.legs) console.log(`  ${leg.mode} ${leg.from} → ${leg.to}: ${minutesToText(leg.departureTime)}–${minutesToText(leg.arrivalTime)}`);
}
console.log('\nEntry warnings:', evaluateEntryRules({ destinationCountry: 'Chile', citizenship: 'India', passportExpiryDays: 220 }));
