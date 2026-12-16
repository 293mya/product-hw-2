const { minutesToText, paretoRoutes, evaluateEntryRules } = require('./routeEngine');
const { demoNetwork } = require('./demoNetwork');

const routes = paretoRoutes(demoNetwork(), { origin: 'HOME_SP', destination: 'HOTEL_SCL', departureTime: 8 * 60 });
for (const route of routes) {
  console.log(`\n${route.objective}: €${route.totalPrice}, ${route.durationMinutes} min`);
  for (const leg of route.legs) console.log(`  ${leg.mode} ${leg.from} → ${leg.to}: ${minutesToText(leg.departureTime)}–${minutesToText(leg.arrivalTime)}`);
}
console.log('\nEntry warnings:', evaluateEntryRules({ destinationCountry: 'Chile', citizenship: 'India', passportExpiryDays: 220 }));
