# Onward design system

## Start with the job

A service adviser should be able to find a car, choose the work and prepare a driver reminder without returning to the dashboard. Keep the current vehicle visible. Put the next action on the same surface as the decision. Preserve manual entry, permission checks, keyboard access and existing shop data.

## Shop floor

Designed for a phone or bay tablet with dirty hands. One list of jobs grouped by state, and one open job: side by side from 900 px, one screen at a time below that with Jobs and Texts along the bottom. The plate is drawn as a plate and is the largest identifier on a job. 48 px targets, one filled action per screen, and every status has a written label. Show only specs the shop has recorded; never suggest or prefill technical values.

## Driver texting

One person presses Send and one text goes to one driver. Nothing is automatic. A driver is texted only after their number and how they agreed are recorded. Every text names the shop, the first says how to stop, and STOP is honoured on every vehicle that shares the number. Show delivery state in words, and never imply a text arrived when it is unconfirmed. Quick messages fill the box for review; they never send.

## Shared styles

Use the variables in wwwroot/css/onward.css. The light and dark palettes share semantic names.

| Role | Token or component |
| --- | --- |
| Canvas, surfaces, dividers | --ow-page, --ow-paper, --ow-line |
| Text, secondary text | --ow-ink, --ow-muted |
| Primary action | --ow-action, --ow-action-hover |
| Neutral interaction | --ow-tint, --ow-ink; keep status colors independent |
| Selected surface and text | --ow-tint, --ow-accent |
| Focus outline | --ow-focus |
| Typography | --ow-font, system sans. Use 14–16 px controls, 20 px section headings and 28–38 px page headings. |
| Spacing | 4, 8, 12, 16, 24, 32 px. Use --ow-gap for related controls. |
| Shapes | --ow-radius for fields, --ow-panel for grouped surfaces |
| Controls and motion | --ow-field minimum touch height, --ow-motion for short transitions |

Use one filled primary action per decision, with quieter alternatives. Use visible focus and text labels beside icons. Respect reduced motion. Give status a written label alongside its color. Keep the desktop rail, compact mobile navigation and consistent form spacing. Never hide the only way to complete a task at small sizes.

## Vehicles

Show actual manufacturer marks as small, decorative identifiers alongside the visible make name, below the model on cards. Keep missing marks hidden, never substitute initials. Keep maker identity separate from year, model and trim. See the photo and logo credits page for assets and sources. Use flat borders, neutral surface colors, and a contrasting keyboard outline instead of tinted glows. 

Use OnwardUI in wwwroot/js/vehicles.js and its companion vehicles.css. Model cards use licensed real reference photos, with the pictured year and trim stated. Saved vehicle views use matching-year photos. Add by model may show a same-model photo from another year, labeled Model reference with the pictured year. The pictured trim may differ from the saved trim, so the photo is not the customer's exact vehicle. For missing photos, keep the text and omit the illustration. Record every photo’s source, photographer, license and edits in wwwroot/vehicle-photos/credits.html. The label, plate and vehicle ID identify a car.

Keep the intake sequence year, make, model, trim, then plate. Show saved trims in vehicle labels. Allow an unknown trim and treat suggestions as examples only.

Show shop vehicles before catalog suggestions when records exist. Keep saved vehicles distinct by ID. Open the correct record directly. Unknown models must remain editable. Search locally before requesting suggestions. Never send plates, names or notes to a model lookup service.

## Reminders and future automations

Use the shared service templates and show the actual due date or odometer, location or booking link, and a plain explanation. Confirm both targets against the vehicle schedule. Only include explicitly driver-facing fields. Copying, scheduling and sending are different actions. Label each accurately. Future automation controls should show the trigger, recipient, channel, preview and next run before activation. Keep draft and active states distinct.

## Acceptance checks

Test keyboard navigation, light and dark themes, narrow and wide layouts, long names, duplicate models, unavailable lookups, validation errors and an empty shop. Verify that saving once creates one vehicle, and that Save & set reminder opens that vehicle. Recheck the calendar, queue filters and account permissions.

### Vehicle previews in the automation planner

Keep vehicle and service controls outside the simulation and SMS forms. Show a labeled example until an advisor selects an active saved record. Use #record only in the picker, and use shared service wording, never free-text reminder descriptions or notes. Only the approved simulation scenario can display a draft. Simulation runs do not store a vehicle selection. The legacy connection check is separate and cannot deliver a text.
