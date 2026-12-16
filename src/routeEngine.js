/**
 * Time-dependent, multimodal routing engine.
 *
 * Nodes are hubs (airport, station, bus terminal). A scheduled edge repeats
 * every day. The algorithm is Dijkstra over arrival states: a traveller may
 * only board a service that leaves after they reach the hub plus a connection
 * buffer. The same engine can rank routes by time, cost, or a balanced score.
 */

const DAY = 24 * 60;

class MinQueue {
  constructor() { this.items = []; }
  push(item) {
    this.items.push(item);
    this.items.sort((a, b) => a.priority - b.priority);
  }
  pop() { return this.items.shift(); }
  get size() { return this.items.length; }
}

function minutesToText(totalMinutes) {
  const day = Math.floor(totalMinutes / DAY);
  const minutes = totalMinutes % DAY;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${day ? `+${day}d ` : ''}${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function nextDeparture(edge, readyAt) {
  if (edge.onDemand) return readyAt;
  const cycles = Math.max(0, Math.ceil((readyAt - edge.departureMinutes) / DAY));
  return edge.departureMinutes + cycles * DAY;
}

function createNetwork(edges) {
  const outgoing = new Map();
  for (const edge of edges) {
    if (!outgoing.has(edge.from)) outgoing.set(edge.from, []);
    outgoing.get(edge.from).push(edge);
  }
  return { edges, outgoing };
}

function scoreIncrement(objective, { wait, duration, price }) {
  if (objective === 'cheapest') return price;
  if (objective === 'balanced') return wait + duration + price * 3;
  return wait + duration; // fastest
}

function routeSignature(legs) {
  return legs.map(leg => leg.id).join('|');
}

/**
 * Finds one best feasible path for one objective.
 * departureTime is minutes after 00:00 on the trip's first day.
 */
function findRoute(network, request, objective = 'fastest') {
  const { origin, destination, departureTime = 8 * 60, connectionBuffer = 45 } = request;
  const queue = new MinQueue();
  const best = new Map();
  const start = { node: origin, arrival: departureTime, cost: 0, score: 0, legs: [] };
  queue.push({ priority: 0, state: start });
  best.set(origin, 0);

  while (queue.size) {
    const { state } = queue.pop();
    if (state.score !== best.get(state.node)) continue;
    if (state.node === destination) {
      return {
        objective,
        origin,
        destination,
        departureTime,
        arrivalTime: state.arrival,
        durationMinutes: state.arrival - departureTime,
        totalPrice: state.cost,
        legs: state.legs,
        signature: routeSignature(state.legs)
      };
    }

    for (const edge of network.outgoing.get(state.node) || []) {
      const buffer = state.legs.length ? connectionBuffer : 0;
      const leavesAt = nextDeparture(edge, state.arrival + buffer);
      const wait = leavesAt - state.arrival;
      const arrivesAt = leavesAt + edge.durationMinutes;
      const nextScore = state.score + scoreIncrement(objective, {
        wait,
        duration: edge.durationMinutes,
        price: edge.price
      });
      if (best.has(edge.to) && best.get(edge.to) <= nextScore) continue;

      best.set(edge.to, nextScore);
      queue.push({
        priority: nextScore,
        state: {
          node: edge.to,
          arrival: arrivesAt,
          cost: state.cost + edge.price,
          score: nextScore,
          legs: state.legs.concat({
            ...edge,
            departureTime: leavesAt,
            arrivalTime: arrivesAt,
            waitMinutes: wait
          })
        }
      });
    }
  }
  return null;
}

function paretoRoutes(network, request) {
  const candidates = ['fastest', 'cheapest', 'balanced']
    .map(objective => findRoute(network, request, objective))
    .filter(Boolean);
  const unique = new Map();
  for (const route of candidates) unique.set(route.signature, route);
  return [...unique.values()].sort((a, b) => a.durationMinutes - b.durationMinutes || a.totalPrice - b.totalPrice);
}

/** A deliberately small rule set. Production data must come from official sources. */
function evaluateEntryRules({ destinationCountry, citizenship, passportExpiryDays = 365, hasTravelInsurance = false }) {
  const warnings = [];
  if (passportExpiryDays < 180) warnings.push({ type: 'passport', severity: 'blocker', message: 'Passport must be valid for at least 180 days.' });
  if (!hasTravelInsurance) warnings.push({ type: 'insurance', severity: 'warning', message: 'Travel insurance has not been added.' });
  if (destinationCountry === 'Chile' && citizenship === 'India') {
    warnings.push({
      type: 'visa', severity: 'warning', message: 'Verify whether a Chile entry visa is required before travel.',
      officialUrl: 'https://serviciomigraciones.cl/en/'
    });
  }
  return warnings;
}

module.exports = {
  DAY,
  createNetwork,
  evaluateEntryRules,
  findRoute,
  minutesToText,
  nextDeparture,
  paretoRoutes
};
