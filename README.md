# Tripwise — route search prototype

Tripwise is a working prototype for building an international door-to-door route. It focuses on the decision before booking: comparing transport sequences, time, price, entry warnings, and alternatives for an individual segment.

## What works

1. Select the departure and arrival city, with optional precise addresses.
2. Provide traveller documents before seeing routes: citizenship, passport issuing country, expiry date, and an optional residence permit.
3. Calculate routes through a transport graph.
4. Compare the visual transport sequence, total time, and total cost.
5. Open a route, replace a transport segment where an alternative exists, and see the total recalculate.
6. Save a route locally in the browser.

## Route-search algorithm

The app stores a limited transport network as a weighted graph:

- cities are graph nodes;
- flights and buses are graph edges;
- every edge has price and duration;
- local door-to-hub and hub-to-address transfers are added before the result is shown.

The application uses Dijkstra's algorithm. It calculates a path with three weight functions:

- **recommended**: duration + 2 × price;
- **fastest**: duration;
- **cheapest**: price.

Identical paths are removed before the results are displayed.

Prices and local transfer estimates are demonstrative. The search and recalculation logic are implemented in the browser.

## Technical scope

This version deliberately focuses on a narrow vertical slice: route search and route customisation. It does not claim to make a real visa decision or serve live prices. A production version would add geocoding, verified transport APIs, visa data from an official provider, shared persistence, and authenticated accounts.

## Run locally

Open index.html in a browser or run: python3 -m http.server 4173

Then open http://127.0.0.1:4173.
