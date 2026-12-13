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

## References

- `references/tripwise-action-logic.png` — detailed user-flow logic, including validation, empty states, saved trips, editing, exit confirmation, and deletion.
- `references/tripwise-wireframes-overview.png` — low-fidelity wireframes for the core prototype screens.
- The corresponding `.svg` files are editable source versions.

## Wireframes

![Core route-search wireframes](wireframes/core-route-search.png)

The key HW2 scenario is limited to this flow: search → compare results → open route details → register if necessary → save → view or edit a saved route. Empty states and form errors are included because they affect the user journey.

## Application logic

![Full application logic](references/tripwise-action-logic.png)

This diagram describes the logic of the whole application, including saved trips, warnings, profile data, editing, and deletion. The HW2 prototype uses only the main route-search flow described above.

## Figma

The working Figma file contains the prototype screens and wireframes.

https://www.figma.com/design/K4M9QpzgyoUqjDQsLtEiQT
