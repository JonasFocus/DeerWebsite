# Fallow Raffle

Triplett Ranch landing page and mobile admin dashboard. The production project is `jonasfocusvercel/fallow-raffle`. Production builds use `npm ci` and `npm run build`. Only dist and the API are served.

## Setup

Use Node 22 or newer. Run `npm ci`, then apply schema.sql once to a fresh development Postgres database. Set DATABASE_URL and ADMIN_PIN (four digits, including any leading zeros) in the server environment. Never commit them. Run `vercel dev` with a separate development database for full-stack testing. Production secrets are stored in Vercel. Redeploy after changing them.

## Operations

- The form stores a reservation for 1 to 25 spots per US phone number. The limit is 126 spots across online reservations. Enter any offline reservations separately before advertising availability.
- /admin lists newest entries first. Search names or phone numbers and tap a number to call. Sessions last 30 minutes.
- The first phone lookup or authenticated admin load at or after assignAt allocates unique random numbers to all saved spots in one transaction. The old offline draw.html is unrelated and must not be used for live entries. Payments and the winner drawing are separate.
- Update the event date, time and stream in config.js. Registration closes at assignAt. Phone lookup reveals numbers only, without identity verification. It does not send SMS. The countdown and calendar use drawAt.
- Keep customer details out of commits, screenshots and issue reports.
