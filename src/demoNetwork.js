const { createNetwork } = require('./routeEngine');

/**
 * Deliberately bounded demo coverage.
 *
 * Every city has a door-to-hub transfer and all country pairs have scheduled
 * flight edges. São Paulo ↔ Buenos Aires also has a bus alternative. The
 * routing engine is real; the timetable is a transparent demo timetable.
 * Google Flights is the source of truth for live availability and price.
 */
const places = {
  SAO_PAULO: {
    country: 'Brazil', city: 'São Paulo', hub: 'GRU', home: 'HOME_SAO_PAULO',
    localMinutes: 32, localPrice: 3
  },
  BUENOS_AIRES: {
    country: 'Argentina', city: 'Buenos Aires', hub: 'EZE', home: 'HOME_BUENOS_AIRES',
    localMinutes: 38, localPrice: 6
  },
  DELHI: {
    country: 'India', city: 'Delhi', hub: 'DEL', home: 'HOME_DELHI',
    localMinutes: 45, localPrice: 5
  }
};

const minutes = (hour, minute = 0) => hour * 60 + minute;

function localEdges() {
  return Object.values(places).flatMap(place => [
    {
      id: `taxi-${place.home.toLowerCase()}-${place.hub.toLowerCase()}`,
      from: place.home, to: place.hub, mode: 'taxi', onDemand: true,
      durationMinutes: place.localMinutes, price: place.localPrice,
      provider: 'Local taxi', bookingProvider: 'Local taxi'
    },
    {
      id: `taxi-${place.hub.toLowerCase()}-${place.home.toLowerCase()}`,
      from: place.hub, to: place.home, mode: 'taxi', onDemand: true,
      durationMinutes: place.localMinutes, price: place.localPrice,
      provider: 'Local taxi', bookingProvider: 'Local taxi'
    }
  ]);
}

function flight({ id, from, to, departure, durationMinutes, connections = 0 }) {
  return {
    id, from, to, mode: 'flight', departureMinutes: departure, durationMinutes,
    // Not a live fare: this only makes deterministic route ranking possible.
    price: 0, provider: 'Google Flights', bookingProvider: 'Google Flights', connections
  };
}

function demoNetwork() {
  return createNetwork([
    ...localEdges(),
    flight({ id: 'flight-gru-eze', from: 'GRU', to: 'EZE', departure: minutes(10), durationMinutes: 185 }),
    flight({ id: 'flight-eze-gru', from: 'EZE', to: 'GRU', departure: minutes(11), durationMinutes: 175 }),
    { id: 'bus-gru-eze', from: 'GRU', to: 'EZE', mode: 'bus', departureMinutes: minutes(9, 30), durationMinutes: 2040, price: 75, provider: 'Regional bus', bookingProvider: 'Bus operator', connections: 1 },
    { id: 'bus-eze-gru', from: 'EZE', to: 'GRU', mode: 'bus', departureMinutes: minutes(9), durationMinutes: 2040, price: 75, provider: 'Regional bus', bookingProvider: 'Bus operator', connections: 1 },
    flight({ id: 'flight-gru-del', from: 'GRU', to: 'DEL', departure: minutes(19, 20), durationMinutes: 1120, connections: 1 }),
    flight({ id: 'flight-del-gru', from: 'DEL', to: 'GRU', departure: minutes(2, 20), durationMinutes: 1135, connections: 1 }),
    flight({ id: 'flight-eze-del', from: 'EZE', to: 'DEL', departure: minutes(21, 10), durationMinutes: 1320, connections: 1 }),
    flight({ id: 'flight-del-eze', from: 'DEL', to: 'EZE', departure: minutes(1, 50), durationMinutes: 1335, connections: 1 })
  ]);
}

module.exports = { demoNetwork, places };
