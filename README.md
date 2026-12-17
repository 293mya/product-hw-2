# Tripwise

[Open the deployed web app](https://tripwise-six-plum.vercel.app)

Tripwise is a travel route planner for comparing international trips before booking. It combines route selection, travel-document screening, private traveller profiles, and saved routes in one browser app.

## What is implemented

- Route search for the supported demo cities, with fastest, cheapest, and balanced options.
- Transport changes within a route and recalculated time and cost.
- Travel-document and transit warnings. The app does not make immigration decisions.
- Supabase email/password authentication, magic links, password reset, private profiles, and saved routes protected by Row Level Security.
- A versioned visa-rule dataset and server-side route, account, and visa-check APIs for local development.

## Open the app

The current deployment is available at [https://tripwise-six-plum.vercel.app](https://tripwise-six-plum.vercel.app). It is the URL to use for review and presentation.

## Sign in and data storage

The deployed client connects directly to Supabase. Create an account from the **Profile** screen, confirm the email if Supabase requests it, then save a traveller profile. Only the authenticated user can read or update their own profile. The public key in `dist/config.js` is a Supabase publishable client key; it is not a server secret.

Before the first production review, apply both SQL files in `supabase/migrations/` through the Supabase SQL Editor. In **Authentication → URL Configuration**, set the Site URL and an allowed redirect URL to `https://tripwise-six-plum.vercel.app/**`. In **Authentication → Email**, configure a custom SMTP sender; Supabase's default SMTP is intentionally rate-limited and is unsuitable for reliable delivery.

## Product logic

![Application logic](references/application-logic.png)

The logic map covers route search, validation, travel documents, route details, segment replacement, saved routes, alerts, profile information, and confirmation states.

[Open the editable logic diagram](references/application-logic.svg)

## Wireframes

![Core route-search wireframes](wireframes/core-route-search.png)

The mobile wireframes define the primary route-search flow and its critical states before visual design.

[Open the editable wireframes](wireframes/core-route-search.svg)

## Designed screens

![Detailed designed Tripwise screens](designs/detailed-key-route-flow.png)

The visual design uses the Tripwise navy, blue, and yellow palette. It shows a door-to-door itinerary, cost and time details, transport alternatives, visa warnings, saved routes, and confirmation states.

[Open the editable screen map](designs/detailed-key-route-flow.svg)

## How the prototype works

The interactive flow is:

1. Choose a departure city and destination city.
2. Optionally add an exact address for the local home/hotel-to-hub part of the route.
3. Choose a date and one to four travellers.
4. Provide citizenship, passport issuing country, passport expiry date, and an optional residence permit.
5. View calculated route options. Each card includes a visual sequence of local transfer and main transport, a short description, total duration, and total cost.
6. Open a route. Press **Change** on a transport segment to reveal the available alternatives directly below that segment.
7. Select an option and press **Apply transport change**. The route total updates immediately. When Change is opened again, the selected option is shown first as the current choice.
8. Save the selected route locally in the browser.

The prototype includes validation and a clear visa disclaimer: it does not make an immigration decision. Official entry requirements must always be checked before travelling.

## Route-search algorithm

The current build includes a tested, standalone technical proof of concept in [`src/routeEngine.js`](src/routeEngine.js):

- transport hubs, addresses and terminals are graph nodes;
- scheduled flights, buses and trains are directed, repeating graph edges;
- local transfers are `onDemand` edges, so they can leave as soon as the traveller is ready;
- each edge contains duration, price, provider and optional booking URL;
- a time-dependent Dijkstra search respects departure times, waiting time and a configurable connection buffer;
- the engine returns distinct fastest, cheapest and balanced candidates;
- document/entry rules are a separate warning layer and never claim to make an immigration decision.

The dataset is intentionally limited and uses a transparent demo timetable. The route computation, segment replacement, and recalculation are real browser-side logic. In production, the same engine would receive live edges from flight, rail, bus and local-transfer provider adapters.

### Demo route coverage and Google Flights hand-off

The currently supported country set is **Brazil, Argentina, and India**. The graph contains São Paulo (GRU), Buenos Aires (EZE), and Delhi (DEL), including door-to-airport taxi legs and all six travel directions. São Paulo ↔ Buenos Aires also has a long-distance bus alternative.

`POST /api/routes` now accepts `departureDate` (`YYYY-MM-DD`) and `travellers` (1–4). Every flight leg returns a Google Flights URL prefilled with its airport pair, selected date, and traveller count. It is an honest hand-off: live seat availability and live prices are checked on Google Flights; Tripwise does not scrape or fabricate a fare.

## Visa database and accounts

The free Supabase demo project is now provisioned with the versioned schema in [`supabase/migrations/20261216_tripwise_profiles_and_visa_rules.sql`](supabase/migrations/20261216_tripwise_profiles_and_visa_rules.sql). It contains a private `profiles` table protected by Row Level Security and a read-only `visa_rules` screening table with Brazil, Argentina, and India seed records.

The project now includes two small, dependency-free server-side data layers:

- [`data/visaRules.json`](data/visaRules.json) is a versioned screening dataset for Brazil, Chile, and Argentina. Every country record contains rule identifiers, conditions, official source URLs, and `lastVerified`. It is deliberately conservative: where nationality-specific logic is not modelled, it returns **check nationality** instead of claiming a visa result.
- Runtime account files (`data/users.json`, `data/sessions.json`, `data/resetTokens.json`) are excluded from git. Passwords are stored with random-salt Node `scrypt` hashes; the traveller profile intentionally stores no passport number, scan, or biometric data.

Available endpoints:

```text
POST /api/visa/check
GET  /api/visa/countries
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
POST /api/auth/request-password-reset
POST /api/auth/reset-password
PUT  /api/profile
```

Google login is intentionally not simulated. `POST /api/auth/google` reports that a real OAuth client ID and redirect URI must be configured first; no third-party login occurs until those credentials exist.

## Run the route engine

```bash
npm test       # runs graph-search and rule tests
npm run demo   # prints a São Paulo → Santiago itinerary
npm start      # serves POST /api/routes on http://127.0.0.1:3000
```

### Route API contract

`POST /api/routes` is a dependency-free local API over the graph engine. Example body:

```json
{
  "origin": "SAO_PAULO",
  "destination": "DELHI",
  "departureDate": "2027-01-14",
  "travellers": 2,
  "departureTime": 480,
  "citizenship": "Argentina",
  "passportExpiryDays": 220,
  "hasTravelInsurance": false
}
```

The response contains distinct route alternatives, each leg's provider and booking URL when known, totals, timing, and entry/document warnings. The current schedule is intentionally demo data; provider adapters replace `demoNetwork` when live integrations are added.

### Global address routing (open stack, no Google key)

`POST /api/global-routes` accepts any pair of textual addresses and uses **Nominatim / OpenStreetMap** to geocode them plus **Valhalla** to request global driving, walking and cycling alternatives. There is no Google dependency and no API key. It deliberately does not invent ticket prices: real air, rail and bus fares need licensed provider adapters and their booking rules.

The public Nominatim endpoint is rate-limited to one request per second and does not permit client-side autocomplete. This service respects that rate limit. Public Valhalla is appropriate for the academic demo; production should use self-hosted Nominatim and Valhalla instances. Copy `.env.example` to `.env` only if you need to replace the public endpoint URLs.

```json
{
  "originAddress": "Avenida Paulista 1578, São Paulo, Brazil",
  "destinationAddress": "Plaza de Armas, Santiago, Chile",
  "modes": ["drive", "walk", "bicycle"]
}
```

## Usability testing tasks

1. Plan a trip from São Paulo to Buenos Aires. Add an exact departure or arrival address if you want to include it in the route.
2. Add traveller documents and compare the available routes. Explain which option you would choose and why.
3. Open a route, change one transport segment, and explain how the price and duration changed.

## Run locally

Open index.html in a browser, or start a local server:

    python3 -m http.server 4173

Then visit http://127.0.0.1:4173.

## Figma

https://www.figma.com/design/K4M9QpzgyoUqjDQsLtEiQT
