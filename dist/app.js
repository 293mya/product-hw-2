const app = document.querySelector('#app');
const cities = {
  'sao paulo': { name: 'São Paulo', country: 'Brazil', hub: 'GRU', address: 'Avenida Paulista 1578, São Paulo, Brazil' },
  'buenos aires': { name: 'Buenos Aires', country: 'Argentina', hub: 'EZE', address: 'Av. Corrientes 1234, Buenos Aires, Argentina' },
  delhi: { name: 'Delhi', country: 'India', hub: 'DEL', address: 'Connaught Place, Delhi, India' }
};
const connections = [
  ['sao paulo','buenos aires','Bus',2040,75], ['sao paulo','buenos aires','Flight',185,105],
  ['sao paulo','delhi','Flight',930,690],
  ['buenos aires','delhi','Flight',1035,730]
];
const graph = Object.fromEntries(Object.keys(cities).map(city => [city, []]));
connections.forEach(([a,b,mode,minutes,price]) => {
  graph[a].push({ from:a, to:b, mode, minutes, price });
  graph[b].push({ from:b, to:a, mode, minutes, price });
});
const storedAccount = JSON.parse(localStorage.getItem('tripwise-demo-account') || 'null');
const state = {
  route: storedAccount ? 'search' : 'welcome', history: [], loggedIn: Boolean(storedAccount), account: storedAccount, authMode: 'register', results: [], selected: null, sort: 'balanced',
  origin: null, destination: null, originAddress: '', destinationAddress: '', activeSegment: null, selectedAlternative: null,
  savedRouteId: null
};
const titleCase = value => value.replace(/\b\w/g, char => char.toUpperCase());
const fmtTime = minutes => {
  const hours = Math.floor(minutes / 60), remainder = minutes % 60;
  return hours ? `${hours}h${remainder ? ` ${remainder}m` : ''}` : `${remainder}m`;
};
const routeCost = route => route.legs.reduce((sum, leg) => sum + leg.price, 0);
const routeTime = route => route.legs.reduce((sum, leg) => sum + leg.minutes, 0);
const routeModes = route => [...new Set(route.legs.map(leg => leg.mode))].join(' + ');
const routeAddress = (city, direction) => {
  const preciseAddress = direction === 'from' ? state.originAddress : state.destinationAddress;
  const place = preciseAddress || cities[city].address;
  return direction === 'from' ? `${place} → ${cities[city].hub}` : `${cities[city].hub} → ${place}`;
};
const clone = object => JSON.parse(JSON.stringify(object));
const SAVED_ROUTES_KEY = 'tripwise-saved-routes';

function getSavedRoutes() {
  const stored = JSON.parse(localStorage.getItem(SAVED_ROUTES_KEY) || 'null');
  if (Array.isArray(stored)) return stored;
  // Keep routes saved in the previous one-route demo version accessible.
  const legacy = JSON.parse(localStorage.getItem('tripwise-route') || 'null');
  if (!legacy) return [];
  const migrated = [{ ...legacy, id: `route-${Date.now()}`, savedAt: new Date().toISOString() }];
  localStorage.setItem(SAVED_ROUTES_KEY, JSON.stringify(migrated));
  return migrated;
}
function putSavedRoutes(routes) { localStorage.setItem(SAVED_ROUTES_KEY, JSON.stringify(routes)); }
function routeAlerts(route) {
  const mainLegs = route.legs.filter(leg => leg.mode !== 'Local transfer');
  const alerts = [{
    level: 'important', icon: '🛂', title: 'Visa and entry requirements',
    text: `Check entry rules for ${cities[route.destination].country} before booking. Requirements depend on nationality, passport, residence status and dates.`
  }];
  if (mainLegs.length > 1) alerts.push({
    level: 'warning', icon: '⏱', title: 'Connection on this route',
    text: `This itinerary has ${mainLegs.length - 1} connection${mainLegs.length > 2 ? 's' : ''}. Allow time for check-in and any transit requirements.`
  });
  return alerts;
}
function savedRouteById(id) { return getSavedRoutes().find(route => route.id === id); }
function alertCount(route) { return routeAlerts(route).length; }

function cityKey(value) {
  const normalized = (value || '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return Object.keys(cities).find(key => normalized.includes(key));
}
function dijkstra(start, finish, objective) {
  const distance = Object.fromEntries(Object.keys(graph).map(node => [node, Infinity]));
  const previous = {};
  const remaining = new Set(Object.keys(graph));
  const weight = edge => objective === 'fast' ? edge.minutes : objective === 'cheap' ? edge.price : edge.minutes + edge.price * 2;
  distance[start] = 0;
  while (remaining.size) {
    let node = [...remaining].reduce((best, candidate) => distance[best] < distance[candidate] ? best : candidate);
    if (distance[node] === Infinity || node === finish) break;
    remaining.delete(node);
    graph[node].forEach(edge => {
      if (!remaining.has(edge.to)) return;
      const alternative = distance[node] + weight(edge);
      if (alternative < distance[edge.to]) { distance[edge.to] = alternative; previous[edge.to] = edge; }
    });
  }
  if (!previous[finish] && start !== finish) return null;
  const path = [];
  for (let node = finish; node !== start;) { const edge = previous[node]; path.unshift(edge); node = edge.from; }
  return path;
}
function makeRoute(legs, origin, destination, label) {
  if (!legs) return null;
  return {
    label, origin, destination,
    legs: [
      { from:'address', to:origin, mode:'Local transfer', minutes:32, price:3, description:routeAddress(origin, 'from') },
      ...legs,
      { from:destination, to:'address', mode:'Local transfer', minutes:24, price:3, description:routeAddress(destination, 'to') }
    ]
  };
}
function allPaths(origin, destination) {
  const paths = [];
  function visit(city, legs, visited) {
    if (city === destination) { paths.push(legs); return; }
    if (legs.length === 3) return;
    graph[city].forEach(edge => {
      if (!visited.has(edge.to)) visit(edge.to, [...legs, edge], new Set([...visited, edge.to]));
    });
  }
  visit(origin, [], new Set([origin]));
  return paths;
}
function createResults(origin, destination) {
  const routes = allPaths(origin, destination).map(legs => makeRoute(legs, origin, destination, 'Alternative')).filter(Boolean);
  const score = (route, objective) => objective === 'fast' ? routeTime(route) : objective === 'cheap' ? routeCost(route) : routeTime(route) + routeCost(route) * 2;
  const selected = [], seen = new Set();
  const signature = route => route.legs.map(leg => leg.from + '-' + leg.to + '-' + leg.mode).join('|');
  ['balanced', 'fast', 'cheap'].forEach(objective => {
    const route = [...routes].sort((a, b) => score(a, objective) - score(b, objective))[0];
    const key = route && signature(route);
    if (!route || seen.has(key)) return;
    seen.add(key);
    selected.push({ ...route, label: objective === 'balanced' ? 'Recommended' : objective === 'fast' ? 'Fastest' : 'Cheapest' });
  });
  [...routes].sort((a, b) => score(a, 'balanced') - score(b, 'balanced')).forEach(route => {
    const key = signature(route);
    if (selected.length < 3 && !seen.has(key)) { seen.add(key); selected.push({ ...route, label: 'Alternative' }); }
  });
  return selected;
}
function go(route, keep = false) { if (!keep) state.history.push(state.route); state.route = route; render(); }
function back() { state.route = state.history.pop() || 'search'; render(); }
function toast(text) { const el = document.querySelector('#toast'); el.textContent = text; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2600); }
function shell(title, lead, body, withBack = false) {
  const header = withBack ? '<div class="topline"><button class="back" data-action="back">← Back</button><span class="eyebrow">Tripwise</span></div>' : '<div class="eyebrow">Tripwise · routes without surprises</div>';
  return header + '<h1>' + title + '</h1>' + (lead ? '<p class="lead">' + lead + '</p>' : '') + body;
}
function modeBadge(mode) { return '<span class="chip">' + mode + '</span>'; }

function welcomeView() {
  return shell('Plan smarter trips', 'Create an account to keep routes, travel alerts and your traveller profile together.',
    '<section class="search-card"><h2>Save your travel planning</h2><p>Keep routes on this device, review visa and connection alerts, and manage account details from one profile.</p><div class="actions"><button class="button primary" data-action="start-register">Create account</button><button class="button" data-action="start-login">Sign in</button><button class="link-button" data-action="continue-guest">Continue as guest</button></div></section><section class="panel"><h2>What you can do as a guest</h2><p>Search routes and compare options. Register at any time to save routes and keep your account information up to date.</p></section>');
}
function authView() {
  const register = state.authMode === 'register';
  const fields = register
    ? '<label class="field">Email<input id="account-email" type="email" autocomplete="email" placeholder="you@example.com"></label><label class="field">Password<input id="account-password" type="password" autocomplete="new-password" placeholder="At least 8 characters"></label><label class="field">Confirm password<input id="account-confirm-password" type="password" autocomplete="new-password" placeholder="Repeat password"></label>'
    : '<label class="field">Email<input id="account-email" type="email" autocomplete="email" placeholder="you@example.com"></label><label class="field">Password<input id="account-password" type="password" autocomplete="current-password" placeholder="Your password"></label>';
  return shell(register ? 'Create your account' : 'Sign in', register ? 'Use an email address you can access. This clickable demo keeps account data only in this browser.' : 'Sign in to continue with your demo account.',
    '<section class="search-card"><div class="search-grid">' + fields + '</div><div id="account-error"></div><div class="actions"><button class="button primary" data-action="submit-account">' + (register ? 'Create account' : 'Sign in') + '</button><button class="button" data-action="switch-auth">' + (register ? 'I already have an account' : 'Create a new account') + '</button>' + (!register ? '<button class="link-button auth-link" data-action="magic-link">Sign in with Magic Link</button>' : '') + '</div></section>', true);
}

function searchView() {
  const options = Object.values(cities).map(city => '<option value="' + city.name + ', ' + city.country + '"></option>').join('');
  return shell('Plan a route', 'Demo network: Brazil, Argentina and India. Select any of the six directions to compare routes.',
    '<section class="search-card"><div class="search-grid">' +
      '<label class="field">From — city, country<input id="from" list="city-list" value="São Paulo, Brazil"></label>' +
      '<label class="field">To — city, country<input id="to" list="city-list" value="Buenos Aires, Argentina"></label>' +
      '<datalist id="city-list">' + options + '</datalist>' +
      '<label class="field">Exact departure address <span class="eyebrow">optional</span><input id="from-address" placeholder="Home, hotel or station"></label>' +
      '<label class="field">Exact arrival address <span class="eyebrow">optional</span><input id="to-address" placeholder="Hotel, home or station"></label>' +
      '<label class="field">Departure date<input id="date" type="date" value="2026-12-18"></label>' +
      '<label class="field">Travellers<select><option value="1">1 traveller</option><option value="2">2 travellers</option><option value="3">3 travellers</option><option value="4">4 travellers</option></select></label>' +
    '</div><div id="form-error"></div><div class="actions"><button class="button primary" data-action="find-routes">Find routes</button></div></section>' +
    '<section class="panel"><h2>How it works</h2><p>Tell us where you are leaving from and where you are going. We build a door-to-door route, compare time and cost, and show where transport can be replaced.</p></section>', false);
}
function documentsView() {
  return shell('Travel documents', 'We use these details to show the relevant entry warning for the route. They are not saved in this demo.',
    '<section class="search-card"><div class="search-grid">' +
      '<label class="field">Citizenship <span class="required">Required</span><select id="citizenship"><option value="">Select citizenship</option><option>Brazil</option><option>Argentina</option><option>India</option></select></label>' +
      '<label class="field">Passport issuing country <span class="required">Required</span><select id="passport"><option value="">Select issuing country</option><option>Brazil</option><option>Argentina</option><option>India</option></select></label>' +
      '<label class="field">Passport expiry date<input id="passport-expiry" type="date" value="2031-09-15"></label>' +
      '<label class="field">Residence permit <span class="eyebrow">optional</span><select id="residence"><option>None</option><option>Schengen area</option><option>United States</option></select></label>' +
    '</div><section class="notice"><b>Why we ask</b><br>Visa and transit rules can depend on citizenship, the passport you use, residence permits and travel dates.</section><div id="document-error"></div><div class="actions"><button class="button primary" data-action="show-routes">Show routes</button></div></section>', true);
}
function routeSketch(route) {
  const legs = route.legs;
  const labels = legs.map(leg => leg.mode === 'Local transfer' ? 'LOCAL' : leg.mode.toUpperCase());
  const width = Math.max(220, labels.length * 62);
  const points = labels.map((_, index) => 18 + index * ((width - 36) / Math.max(labels.length - 1, 1)));
  return '<svg class="route-sketch" viewBox="0 0 ' + width + ' 54" role="img" aria-label="Transport route">' +
    '<line x1="' + points[0] + '" y1="20" x2="' + points[points.length - 1] + '" y2="20" stroke="#94a3b8" stroke-width="2"/>' +
    points.map((point, index) => '<circle cx="' + point + '" cy="20" r="9" fill="' + (labels[index] === 'FLIGHT' ? '#2563eb' : '#f3c645') + '"/><text x="' + point + '" y="44" text-anchor="middle" font-size="9" fill="#334155">' + labels[index] + '</text>').join('') +
  '</svg>';
}
function resultsView() {
  const route = state.selected || state.results[0];
  if (!route) return searchView();
  const cards = state.results.map((result, index) =>
    '<article class="route-card route-choice"><div>' + routeSketch(result) +
      '<h3>' + result.legs.filter(leg => leg.mode !== 'Local transfer').map(leg => leg.mode + ' to ' + cities[leg.to].name).join(' · ') + '</h3>' +
      '<p>' + fmtTime(routeTime(result)) + ' door to door · ' + (result.legs.length - 2) + ' main segment(s)</p>' +
      '<p><b>€' + routeCost(result) + '</b> · ' + result.label + '</p>' +
    '</div><button class="button primary" data-action="open-route" data-index="' + index + '">Details</button></article>'
  ).join('');
  return shell(cities[route.origin].name + ' → ' + cities[route.destination].name, 'Each option shows the sequence of transport, its total time and its total price.', '<div class="route-list">' + cards + '</div>', true);
}
function segmentCard(leg, index, editable) {
  const canChange = editable && leg.mode !== 'Local transfer';
  const alternativeList = canChange && state.activeSegment === index ? alternativesFor(leg, index) : '';
  const description = leg.description || (cities[leg.from].name + ' → ' + cities[leg.to].name);
  return '<div class="segment"><b>' + modeBadge(leg.mode) + ' ' + description + '</b><br><span>' + fmtTime(leg.minutes) + ' · €' + leg.price + '</span>' +
    (canChange ? '<button class="button" aria-expanded="' + (state.activeSegment === index) + '" data-action="change-segment" data-index="' + index + '">Change transport</button>' : '') + alternativeList + '</div>';
}
function optionsForLeg(leg) {
  const isCurrent = edge => edge.mode === leg.mode && edge.minutes === leg.minutes && edge.price === leg.price;
  return graph[leg.from].filter(edge => edge.to === leg.to).sort((a, b) => Number(isCurrent(b)) - Number(isCurrent(a)));
}
function alternativesFor(leg, index) {
  const alternatives = optionsForLeg(leg);
  if (alternatives.length < 2) return '<p class="eyebrow">No alternate transport in the current demo network.</p>';
  return '<div class="route-list segment-options">' + alternatives.map((edge, optionIndex) => {
    const active = state.selectedAlternative === optionIndex;
    const deltaPrice = edge.price - leg.price;
    const deltaTime = edge.minutes - leg.minutes;
    return '<button class="button ' + (active ? 'primary' : '') + '" data-action="pick-alternative" data-index="' + index + '" data-option="' + optionIndex + '">' +
      edge.mode + ' · €' + edge.price + ' · ' + fmtTime(edge.minutes) +
      (optionIndex === 0 ? ' · Current' : ' (' + (deltaPrice > 0 ? '+' : '') + '€' + deltaPrice + ', ' + (deltaTime < 0 ? '' : '+') + fmtTime(deltaTime) + ')') + '</button>';
  }).join('') + '<div class="actions"><button class="button primary" data-action="apply-alternative" data-index="' + index + '">Apply transport change</button><button class="button" data-action="close-transport">Close</button></div></div>';
}
function detailsView() {
  const route = state.selected;
  if (!route) return resultsView();
  const total = routeCost(route), time = routeTime(route);
  return shell('Route details', cities[route.origin].address + ' → ' + cities[route.destination].address,
    '<section class="summary"><div class="metric"><b>€' + total + '</b>total cost</div><div class="metric"><b>' + fmtTime(time) + '</b>door-to-door time</div><div class="metric"><b>' + (route.legs.length - 2) + '</b>transport segments</div></section>' +
    '<section class="notice"><h3>Visa and entry</h3><p>Destination: ' + cities[route.destination].country + '. This is a demo warning only — official requirements depend on nationality, passport, residence status and dates.</p><button class="button" data-action="visa">Read the warning</button></section>' +
    '<section class="panel"><h2>Door-to-door itinerary</h2>' + route.legs.map((leg, index) => segmentCard(leg, index, true)).join('') + '</section>' +
    '<div class="actions"><button class="button" data-action="reset-route">Reset changes</button><button class="button primary" data-action="save">' + (state.savedRouteId ? 'Save changes' : 'Save route') + '</button>' + (state.savedRouteId ? '<button class="button danger" data-action="confirm-delete">Delete saved route</button>' : '') + '</div>', true);
}
function tripsView() {
  const saved = getSavedRoutes();
  if (!saved.length) return shell('Saved trips', 'Your saved routes live here.', '<div class="empty"><div class="icon">♡</div><h2>No saved routes yet</h2><p>Find a route and keep it for later.</p><button class="button primary" data-route="search">Find routes</button></div>');
  const cards = saved.map(route => '<article class="route-card"><div><p class="eyebrow">Saved ' + new Date(route.savedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + '</p><h2>' + cities[route.origin].name + ' → ' + cities[route.destination].name + '</h2><p>€' + routeCost(route) + ' · ' + fmtTime(routeTime(route)) + ' · ' + (route.legs.length - 2) + ' main segment(s)</p><span class="chip good">Saved</span><span class="chip warn">' + alertCount(route) + ' alert' + (alertCount(route) === 1 ? '' : 's') + '</span></div><button class="button primary" data-action="open-saved" data-id="' + route.id + '">Open route</button></article>').join('');
  return shell('Saved trips', saved.length + ' saved route' + (saved.length === 1 ? '' : 's') + ' on this device.', '<div class="route-list">' + cards + '</div>');
}
function profileView() {
  if (!state.account) return shell('Traveller profile', 'Sign in or create an account to manage your details and keep saved routes.', '<section class="empty"><div class="icon">◉</div><h2>Your account is not set up</h2><p>Register to save account details, routes and travel alerts in the demo.</p><button class="button primary" data-action="start-register">Create account</button><button class="button" data-action="start-login">Sign in</button></section>');
  return shell('Traveller profile', 'Manage your account and travel information.',
    '<section class="panel"><h2>Account</h2><div class="profile-grid"><label class="field">Email address<input id="profile-email" type="email" value="' + state.account.email + '" autocomplete="email"></label><div><p class="eyebrow">Account status</p><p><span class="chip good">Active</span></p></div></div><div class="actions"><button class="button primary" data-action="save-email">Update email</button></div></section>' +
    '<section class="panel"><h2>Change password</h2><p>Choose a password with at least 8 characters.</p><div class="search-grid"><label class="field">Current password<input id="current-password" type="password" autocomplete="current-password"></label><label class="field">New password<input id="new-password" type="password" autocomplete="new-password"></label><label class="field">Confirm new password<input id="confirm-new-password" type="password" autocomplete="new-password"></label></div><div id="profile-error"></div><div class="actions"><button class="button primary" data-action="change-password">Update password</button></div></section>' +
    '<section class="panel"><h2>Traveller information</h2><p><b>Citizenship:</b> Brazil</p><p><b>Passport:</b> Brazil · valid until 2031</p><p class="eyebrow">Passport data is not stored in this clickable demo.</p></section><div class="actions"><button class="button danger" data-action="logout">Sign out</button></div>');
}
function alertsView() {
  const routes = getSavedRoutes();
  if (!routes.length) return shell('Travel alerts', 'Alerts are created for saved routes.', '<div class="empty"><div class="icon">⚠</div><h2>No travel alerts yet</h2><p>Save a route to see its visa, transit and route notices here.</p><button class="button primary" data-route="search">Find routes</button></div>');
  const cards = routes.flatMap(route => routeAlerts(route).map(alert => '<article class="alert-card ' + alert.level + '"><div><p class="eyebrow">' + cities[route.origin].name + ' → ' + cities[route.destination].name + '</p><h3>' + alert.icon + ' ' + alert.title + '</h3><p>' + alert.text + '</p></div><button class="button" data-action="open-saved" data-id="' + route.id + '">View route</button></article>')).join('');
  return shell('Travel alerts', 'Review these notices before booking or travelling.', '<div class="route-list">' + cards + '</div>');
}
function render() {
  const views = { welcome:welcomeView, auth:authView, search:searchView, documents:documentsView, results:resultsView, details:detailsView, trips:tripsView, alerts:alertsView, profile:profileView };
  app.innerHTML = (views[state.route] || searchView)();
  document.querySelectorAll('[data-route]').forEach(element => element.classList.toggle('active', element.dataset.route === state.route));
  document.querySelector('#user-status').textContent = state.account ? state.account.email : 'Guest';
}
function modal(title, text, buttons) { document.querySelector('#modal-root').innerHTML = '<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true"><h2>' + title + '</h2><p>' + text + '</p><div class="actions">' + buttons + '</div></section></div>'; }
document.addEventListener('click', event => {
  const element = event.target.closest('button,a');
  if (!element) return;
  if (element.dataset.route) { event.preventDefault(); go(element.dataset.route); return; }
  const action = element.dataset.action;
  if (!action) return;
  if (action === 'continue-guest') { state.route = 'search'; state.history = []; render(); return; }
  if (action === 'start-register') { state.authMode = 'register'; go('auth'); return; }
  if (action === 'start-login') { state.authMode = 'login'; go('auth'); return; }
  if (action === 'switch-auth') { state.authMode = state.authMode === 'register' ? 'login' : 'register'; render(); return; }
  if (action === 'magic-link') { modal('Magic Link', 'Magic Link is the password-free fallback. The Supabase project and schema are preserved, but this static demo has no browser-safe project key configured, so it cannot honestly send an email yet. Use email and password here, or add the Supabase public configuration before enabling delivery.', '<button class="button primary" data-action="close-modal">I understand</button>'); return; }
  if (action === 'submit-account') {
    const email = document.querySelector('#account-email').value.trim().toLowerCase();
    const password = document.querySelector('#account-password').value;
    const confirm = document.querySelector('#account-confirm-password');
    if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 8 || (confirm && password !== confirm.value)) {
      document.querySelector('#account-error').innerHTML = '<div class="form-error">Enter a valid email and a matching password with at least 8 characters.</div>'; return;
    }
    state.account = { email }; state.loggedIn = true; localStorage.setItem('tripwise-demo-account', JSON.stringify(state.account)); state.route = 'search'; state.history = []; render(); toast(state.authMode === 'register' ? 'Account created for this demo.' : 'Signed in.'); return;
  }
  if (action === 'save-email') {
    const email = document.querySelector('#profile-email').value.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) { document.querySelector('#profile-error').innerHTML = '<div class="form-error">Enter a valid email address.</div>'; return; }
    state.account.email = email; localStorage.setItem('tripwise-demo-account', JSON.stringify(state.account)); render(); toast('Email address updated.'); return;
  }
  if (action === 'change-password') {
    const current = document.querySelector('#current-password').value;
    const password = document.querySelector('#new-password').value;
    const confirm = document.querySelector('#confirm-new-password').value;
    if (!current || password.length < 8 || password !== confirm) { document.querySelector('#profile-error').innerHTML = '<div class="form-error">Enter your current password and matching new passwords with at least 8 characters.</div>'; return; }
    document.querySelector('#profile-error').innerHTML = ''; document.querySelector('#current-password').value = ''; document.querySelector('#new-password').value = ''; document.querySelector('#confirm-new-password').value = ''; toast('Password updated for this demo session.'); return;
  }
  if (action === 'logout') { localStorage.removeItem('tripwise-demo-account'); state.account = null; state.loggedIn = false; state.route = 'welcome'; state.history = []; render(); toast('Signed out.'); return; }
  if (action === 'back') { back(); return; }
  if (action === 'find-routes') {
    const origin = cityKey(document.querySelector('#from').value), destination = cityKey(document.querySelector('#to').value);
    if (!origin || !destination || origin === destination) {
      document.querySelector('#form-error').innerHTML = '<div class="form-error">Choose two different supported cities.</div>'; return;
    }
    state.origin = origin; state.destination = destination;
    state.originAddress = document.querySelector('#from-address').value.trim();
    state.destinationAddress = document.querySelector('#to-address').value.trim();
    go('documents'); return;
  }
  if (action === 'show-routes') {
    if (!document.querySelector('#citizenship').value || !document.querySelector('#passport').value) {
      document.querySelector('#document-error').innerHTML = '<div class="form-error">Select citizenship and passport issuing country.</div>'; return;
    }
    state.results = createResults(state.origin, state.destination); state.selected = clone(state.results[0]); go('results'); return;
  }
  if (action === 'open-route') { state.selected = clone(state.results[Number(element.dataset.index)]); state.savedRouteId = null; state.activeSegment = null; go('details'); return; }
  if (action === 'change-segment') { const index = Number(element.dataset.index); state.activeSegment = state.activeSegment === index ? null : index; state.selectedAlternative = state.activeSegment === null ? null : 0; render(); return; }
  if (action === 'close-transport') { state.activeSegment = null; state.selectedAlternative = null; render(); return; }
  if (action === 'pick-alternative') { state.activeSegment = Number(element.dataset.index); state.selectedAlternative = Number(element.dataset.option); render(); return; }
  if (action === 'apply-alternative') {
    if (state.selectedAlternative === null) { toast('Choose a transport option first.'); return; }
    const index = Number(element.dataset.index), current = state.selected.legs[index];
    state.selected.legs[index] = clone(optionsForLeg(current)[state.selectedAlternative]);
    state.activeSegment = null; state.selectedAlternative = null; render(); toast('Transport updated. Total recalculated.'); return;
  }
  if (action === 'reset-route') { state.selected = clone(state.results[0]); state.activeSegment = null; render(); toast('Route reset.'); return; }
  if (action === 'save') {
    const routes = getSavedRoutes();
    const route = { ...clone(state.selected), id: state.savedRouteId || `route-${Date.now()}`, savedAt: new Date().toISOString() };
    const existing = routes.findIndex(item => item.id === route.id);
    if (existing === -1) routes.unshift(route); else routes[existing] = route;
    putSavedRoutes(routes);
    state.savedRouteId = route.id;
    render(); toast(existing === -1 ? 'Route saved on this device.' : 'Saved route updated.'); return;
  }
  if (action === 'open-saved') {
    const saved = savedRouteById(element.dataset.id);
    if (!saved) { toast('This saved route is no longer available.'); render(); return; }
    state.selected = clone(saved); state.savedRouteId = saved.id; state.activeSegment = null; go('details'); return;
  }
  if (action === 'confirm-delete') {
    modal('Delete saved route?', 'This will remove the route and its associated travel alerts from this device.', '<button class="button" data-action="close-modal">Cancel</button><button class="button danger" data-action="delete-saved">Delete</button>'); return;
  }
  if (action === 'delete-saved') {
    putSavedRoutes(getSavedRoutes().filter(route => route.id !== state.savedRouteId));
    state.selected = null; state.savedRouteId = null; document.querySelector('#modal-root').innerHTML = ''; go('trips'); toast('Saved route deleted.'); return;
  }
  if (action === 'visa') { modal('Check visa requirements', 'The current demo does not make an immigration decision. Before travelling, verify rules through an official government source using the traveller’s nationality, passport and dates.', '<button class="button primary" data-action="close-modal">I understand</button>'); return; }
  if (action === 'close-modal') { document.querySelector('#modal-root').innerHTML = ''; return; }
});
render();
