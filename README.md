# Product HW 2 — Tripwise

Clickable local prototype and reference materials for an international-trip planner that considers visa and transit requirements.

## HW2 scope

### Product feature

Search, compare, and save an international route with visa and transit requirements.

### Problem

Planning an international trip is difficult when a traveller must compare routes from several carriers and check whether each option is compatible with visa and transit requirements. Tripwise helps travellers compare alternatives by price, duration, and number of transfers, then shows entry requirements before they save a selected route.

## Run locally

### [Open the prototype](./index.html)

Open `index.html` in a browser, or run:

```bash
python3 -m http.server 4173
```

Then open `http://127.0.0.1:4173`.

The prototype includes search, validation, empty results, route details, sign-in, saved trips, editing, exit confirmation, deletion confirmation, warnings, and a traveller profile. It is intentionally local-only: no site is deployed.

## Materials

- `wireframes/core-route-search.png` — detailed black-and-white mobile wireframes for the selected HW2 path.
- `references/application-logic.png` — the full application-logic tree, including additional branches and states.
- The corresponding `.svg` files are editable source versions.

## Wireframes

![Core route-search wireframes](wireframes/core-route-search.png)

The key HW2 scenario is limited to this flow: search → compare results → open route details → register if necessary → save → view or edit a saved route. Empty states and form errors are included because they affect the user journey.

## Логика приложения

![Логика приложения](references/application-logic.png)

Это дерево показывает логику всего приложения: поиск, проверки, пустые состояния, сохранённые маршруты, редактирование, выход и удаление. В рамках HW2 мы реализуем только главный путь поиска маршрута, показанный в блоке Wireframes выше.

## Designed screens

![Detailed designed Tripwise screens](designs/detailed-key-route-flow.png)

Detailed mobile UI and transition map for the selected HW2 path. The screens use the Tripwise navy, blue, and yellow palette. They show a door-to-door itinerary with taxi, flight, and metro segments; a per-segment price breakdown; transport alternatives with route recalculation; separate sign-in and registration states; saved-route details; and the back-without-saving confirmation. Every arrow states the tap and the destination screen.

## Figma

The working Figma file contains the prototype screens and wireframes.

https://www.figma.com/design/K4M9QpzgyoUqjDQsLtEiQT
