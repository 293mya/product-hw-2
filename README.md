# Tripwise — Product HW 2

[Open the clickable prototype](https://tripwise-product-hw2.mmayyyyyyy.chatgpt.site)

Tripwise helps travellers compare international door-to-door routes and understand visa and transit requirements before they save a trip.

## The problem

Planning an international trip is difficult when a traveller must compare several carriers, prices, durations, transfers, and entry requirements. Tripwise puts those decisions in one route flow.

## Selected feature

This homework focuses on one core feature: search, compare, customise, and save an international route.

## Clickable prototype

[Launch Tripwise](https://tripwise-product-hw2.mmayyyyyyy.chatgpt.site)

The prototype demonstrates the following path:

1. Enter a departure point, destination, and date.
2. Compare route options by price, duration, transfers, and segments.
3. Open a route with door-to-door details.
4. Change a transport segment and review the updated total.
5. Sign in or create an account to save the route.
6. Open, edit, or delete the saved trip.
7. Exit editing safely with a confirmation dialog.

It also includes validation, empty-result, empty-saved-trip, deletion-confirmation, and sign-out states.

## Usability testing tasks

Ask each participant to speak aloud while completing the tasks. Do not explain where controls are located.

1. **Find and compare a route.** Plan a trip from Moscow to Paris for 12 June. Compare the available routes and open the option that you consider the best value. Explain what information influenced your choice.

2. **Change one transport segment.** In the selected route, replace the airport taxi with the airport bus. Check the new route duration and total price. Tell us whether you understand what changed and why.

3. **Save and safely edit a trip.** Save the route. If you do not have an account, create one; otherwise, sign in. Open the saved trip, start editing it, then try to leave without saving. Explain what you expect each option in the confirmation dialog to do.

## Product logic

![Application logic](references/application-logic.png)

This diagram describes the full Tripwise product: route search, validation, empty states, saved trips, editing, exit confirmation, deletion, alerts, and profile information. The clickable prototype concentrates on the route-search path above.

[Open the editable logic diagram](references/application-logic.svg)

## Wireframes

![Core route-search wireframes](wireframes/core-route-search.png)

These black-and-white mobile wireframes define the primary flow and its critical states before visual design.

[Open the editable wireframes](wireframes/core-route-search.svg)

## Designed screens

![Detailed designed Tripwise screens](designs/detailed-key-route-flow.png)

The detailed UI uses the Tripwise navy, blue, and yellow palette. It shows taxi, flight, and metro segments; a price breakdown; transport alternatives; sign-in and registration; saved-trip details; and the confirmation shown when a traveller leaves an unsaved edit.

[Open the editable screen map](designs/detailed-key-route-flow.svg)

## Run locally

Open index.html in a browser, or start a local server:

    python3 -m http.server 4173

Then visit http://127.0.0.1:4173.

## Figma

The Figma source file contains the project screens and wireframes:

https://www.figma.com/design/K4M9QpzgyoUqjDQsLtEiQT
