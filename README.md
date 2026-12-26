# Renewal Desk

A small MERN app for keeping domain, SSL certificate, and subscription renewals in one place instead of spread across provider dashboards and email threads.

![Dashboard](docs/screenshots/dashboard.png)

## What it does

- Sign up and sign in with email and password (JWT auth, `bcryptjs` password hashing).
- Add, edit, and delete renewals with provider, identifier, renewal date, cost + currency, status, auto-renew flag, and notes.
- Search by name, filter by type or status, and show active renewals due within 7 or 30 days.
- Keeps every record tied to the logged-in user — one account cannot read or change another's data.
- Keeps you signed in across reloads using `localStorage`, and logs you out automatically on `401`.

## Stack

- **Client:** React 19, Vite 8, plain CSS, Fetch API
- **Server:** Node.js, Express 5, Mongoose 9, MongoDB
- **Auth:** `jsonwebtoken`, `bcryptjs`
- **Tests:** Node's built-in test runner (`node:test`)

## Project layout

```text
client/src/
  App.jsx                  # Auth session state; switches between AuthScreen and Dashboard
  components/
    AuthScreen.jsx         # Login and registration forms
    Dashboard.jsx          # Fetches renewals, manages filters, search, and CRUD actions
    RenewalCard.jsx        # Single renewal row with edit/delete buttons
    RenewalForm.jsx        # Create/edit modal form
    Field.jsx              # Label + input wrapper
  services/api.js          # fetch wrapper and localStorage session helpers
  utils/renewals.js        # Constants, form mapping, date/currency formatters

server/src/
  server.js                # Connects to MongoDB, then starts HTTP server
  app.js                   # Express middleware, routes, 32 KB JSON limit, error handlers
  config/db.js             # Mongoose connection helper
  models/                  # User and Renewal schemas (passwordHash excluded by default)
  middleware/              # JWT bearer auth, HttpError, centralized error handler
  validators/              # Input checks (blocks unknown fields, bad dates, client userId)
  routes/                  # /api/health, /api/auth, /api/renewals
  integration.test.js      # End-to-end API + real MongoDB persistence/isolation tests
```

During dev, Vite proxies `/api` requests to the Express server.

## API

Protected routes expect `Authorization: Bearer <token>`. Auth routes return `{ user, token }`, list returns `{ renewals }`, and single-item routes return `{ renewal }`.

| Method | Route | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | `200` when MongoDB is connected, `503` otherwise |
| `POST` | `/api/auth/register` | No | Creates user with `name`, `email`, `password` (`409` on duplicate email) |
| `POST` | `/api/auth/login` | No | Returns JWT and user (`401` on bad credentials) |
| `GET` | `/api/renewals` | Yes | Lists your renewals sorted by `renewalDate` |
| `GET` | `/api/renewals?dueWithinDays=N` | Yes | Active renewals due from start of today through end of day `N` (UTC, `0–3650`) |
| `GET` | `/api/renewals/:id` | Yes | Reads one of your renewals (`404` if missing or owned by someone else) |
| `POST` | `/api/renewals` | Yes | Creates a renewal; server sets `userId` from the token |
| `PUT` | `/api/renewals/:id` | Yes | Replaces editable fields (requires full set of required fields) |
| `PATCH` | `/api/renewals/:id` | Yes | Updates a subset of editable fields |
| `DELETE` | `/api/renewals/:id` | Yes | Deletes the renewal (`204 No Content`) |

Renewal fields: `name`, `type` (`domain` | `ssl` | `subscription`), `provider`, optional `identifier`, `renewalDate`, `cost: { amount, currency }`, optional `status` (`active` | `renewed` | `cancelled`), optional `autoRenew`, and optional `notes`. JSON payloads are capped at 32 KB.

## Running locally

Requirements: Node.js and a running MongoDB instance (local or Atlas).

```sh
npm --prefix server install
npm --prefix client install
cp server/.env.example server/.env
```

Edit `server/.env` and set:

- `PORT` (defaults to `5000`)
- `MONGODB_URI`
- `JWT_SECRET` (use a random private value)
- `JWT_EXPIRES_IN` (e.g. `1d`)

Start the API and client in two separate terminals:

```sh
cd server && npm run dev
cd client && npm run dev
```

## Tests and checks

From `server/`:

```sh
npm test
```

Runs 23 tests covering validators, JWT parsing, error handling, HTTP limits, and real MongoDB integration (`server/src/integration.test.js`): hashed password storage, duplicate email `409`, full CRUD persistence, cross-user isolation on every route, and UTC `dueWithinDays` filtering.

- If `TEST_MONGODB_URI` is set, integration tests use it and delete only the documents they create.
- Otherwise they connect to a unique temporary database on `mongodb://127.0.0.1:27017` and drop it afterward (or skip if local MongoDB is not running).

From `client/`:

```sh
npm run lint
npm run build
```

## Verification notes

In addition to `npm test` (23/23 passing with no Mongoose warnings), the app was tested end-to-end in the browser against MongoDB Atlas:

- Signup (including trimming extra spaces from the displayed name), login, logout, and session persistence on reload.
- Adding a renewal, reloading to confirm it stayed saved, editing fields and status to `renewed`, reloading again, and checking that `Due in 7 days` included active items and excluded `renewed` ones.
- Two-user isolation: registering a first user and saving a renewal, logging out without deleting it, registering a second user and confirming their dashboard stayed empty (including after reload), then logging back in as the first user, deleting the renewal, and reloading to confirm it was gone. Temporary test accounts were removed from Atlas afterward.

## Screenshots

![Login](docs/screenshots/login.png)

![Registration](docs/screenshots/register.png)

## Limitations

- `dueWithinDays` only counts `active` renewals and uses UTC day boundaries.
- Marking a renewal as `renewed` does not automatically move its date forward.
- Empty form fields rely on native browser validation.
- No reminder emails or scheduled notifications.
- JWT is stored in `localStorage` rather than an `HttpOnly` cookie.

## AI development experience

I built this project with help from AI coding tools (Code0 with the Copilot provider during initial development, followed by AI-assisted refactoring and testing) and reviewed and adjusted the output along the way:

- **Schema cleanup:** Trimmed extra suggested fields (`role`, `timezone`, `purchaseDate`, and an `expired` status) so the model matched my design.
- **API and frontend:** Used AI assistance for Express routes, Mongoose models, JWT auth middleware, validation, React screens, and splitting the original `App.jsx` into smaller modules.
- **Checks and fixes:** Caught and fixed date validation (impossible calendar dates), case-insensitive `Bearer` headers, UTC midnight boundary handling for renewals due today, expired-session logout on `401`, and Mongoose 9's deprecated `new: true` option. Added real MongoDB integration tests and ran browser CRUD + two-user isolation checks against Atlas.
