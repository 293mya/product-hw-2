const { createNetwork } = require('./routeEngine');

const places = {
  SAO_PAULO: { country: 'Brazil', hub: 'GRU' },
  BUENOS_AIRES: { country: 'Argentina', hub: 'EZE' },
  SANTIAGO: { country: 'Chile', hub: 'SCL' }
};

function demoNetwork() {
  return createNetwork([
    { id: 'taxi-home-gru', from: 'HOME_SP', to: 'GRU', mode: 'taxi', onDemand: true, durationMinutes: 32, price: 3, provider: 'Local taxi' },
    { id: 'flight-gru-eze', from: 'GRU', to: 'EZE', mode: 'flight', departureMinutes: 10 * 60, durationMinutes: 185, price: 105, provider: 'Aviasales', bookingUrl: 'https://www.aviasales.com/' },
    { id: 'bus-gru-eze', from: 'GRU', to: 'EZE', mode: 'bus', departureMinutes: 9 * 60 + 30, durationMinutes: 2040, price: 75, provider: 'Bus operator' },
    { id: 'flight-eze-scl', from: 'EZE', to: 'SCL', mode: 'flight', departureMinutes: 14 * 60, durationMinutes: 130, price: 98, provider: 'Aviasales', bookingUrl: 'https://www.aviasales.com/' },
    { id: 'bus-eze-scl', from: 'EZE', to: 'SCL', mode: 'bus', departureMinutes: 13 * 60, durationMinutes: 1880, price: 69, provider: 'Bus operator' },
    { id: 'taxi-scl-hotel', from: 'SCL', to: 'HOTEL_SCL', mode: 'taxi', onDemand: true, durationMinutes: 24, price: 24, provider: 'Local taxi' }
  ]);
}

module.exports = { demoNetwork, places };
