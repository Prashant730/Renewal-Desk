# Renewal Desk

Renewal Desk is a MERN application for recording and tracking domain, SSL certificate, and subscription renewal dates.

## Problem it solves

Renewal dates and costs are often scattered across provider accounts, emails, and notes. Renewal Desk keeps those details in one account-scoped dashboard so users can review upcoming dates and manage their renewal records.

## Features

- Register and sign in with an email and password.
- Add, view, edit, and delete renewal records.
- Track type, provider, identifier, renewal date, cost and currency, status, auto-renew setting, and notes.
- Search by name and filter by type and status.
- Filter active renewals due within 7 or 30 days.
- Persist the signed-in session in browser local storage.
- Scope renewal reads and changes to the authenticated user.

## Tech stack

- **Frontend:** React 19, Vite 8, JavaScript, plain CSS, Fetch API.
- **Backend:** Node.js, Express 5, Mongoose 9.
- **Database:** MongoDB.
- **Authentication:** JSON Web Tokens and bcryptjs.
- **Tests:** Node.js built-in test runner (`node:test`).

## Architecture

The React client uses component state for authentication, renewal data, forms, and filters. It calls the backend with `fetch`; the Vite development server proxies `/api` requests to the backend.

The Express application mounts authentication and renewal routes under `/api/auth` and `/api/renewals`. Authentication issues a JWT, and renewal routes verify the bearer token before querying MongoDB. Renewal queries and mutations include the authenticated `userId`. Mongoose models define users and renewals, and the server connects to MongoDB before listening.

Renewals use these fields: `userId`, `name`, `type` (`domain`, `ssl`, or `subscription`), `provider`, `identifier`, `renewalDate`, `cost` (`amount` and `currency`), `status` (`active`, `renewed`, or `cancelled`), `autoRenew`, and `notes`. Mongoose adds `createdAt` and `updatedAt`.

## API routes

Protected routes require `Authorization: Bearer <token>`. JSON responses wrap authentication results as `{ "user": ..., "token": ... }`, renewal collections as `{ "renewals": [...] }`, and single renewals as `{ "renewal": ... }`.

| Method   | Route                           | Authentication | Description                                                                                                             |
| -------- | ------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/health`                   | No             | Report API and MongoDB readiness; returns `503` if the database is disconnected.                                        |
| `POST`   | `/api/auth/register`            | No             | Register with `name`, `email`, and `password`; returns a user and token.                                                |
| `POST`   | `/api/auth/login`               | No             | Sign in with `email` and `password`; returns a user and token.                                                          |
| `POST`   | `/api/renewals`                 | Yes            | Create a renewal. The server assigns `userId`.                                                                          |
| `GET`    | `/api/renewals`                 | Yes            | List the authenticated user's renewals, sorted by `renewalDate`.                                                        |
| `GET`    | `/api/renewals?dueWithinDays=N` | Yes            | List active renewals dated from the start of today through the end of day N (UTC); N must be an integer from 0 to 3650. |
| `GET`    | `/api/renewals/:id`             | Yes            | Read one of the authenticated user's renewals.                                                                          |
| `PUT`    | `/api/renewals/:id`             | Yes            | Update a renewal using the full required editable field set.                                                            |
| `PATCH`  | `/api/renewals/:id`             | Yes            | Partially update a renewal's editable fields.                                                                           |
| `DELETE` | `/api/renewals/:id`             | Yes            | Delete a renewal; returns `204 No Content`.                                                                             |

Renewal create and update bodies use `name`, `type`, `provider`, optional `identifier`, `renewalDate`, `cost: { amount, currency }`, optional `status`, optional `autoRenew`, and optional `notes`. `userId` is assigned from the token and is not accepted as a client field.

The API accepts JSON request bodies up to 32 KB.

## Setup

Install Node.js and make MongoDB available. From the project root, install dependencies and copy the example environment file:

```sh
npm --prefix server install
npm --prefix client install
cp server/.env.example server/.env
```

Set the following variable names in `server/.env`; use a private JWT secret.

- `PORT`
- `MONGODB_URI`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`

## Run and test

Start the backend from `server/`:

```sh
npm run dev
```

Start the frontend in a second terminal from `client/`:

```sh
npm run dev
```

Run backend tests from `server/`:

```sh
npm test
```

Build and lint the frontend from `client/`:

```sh
npm run build
npm run lint
```

## Screenshots

![Dashboard](docs/screenshots/dashboard.png)

![Login](docs/screenshots/login.png)

![Registration](docs/screenshots/register.png)

## Known limitations

- “Due in N days” shows only active renewals.
- Marking a renewal as `renewed` does not advance its date.
- Empty fields use browser validation.
- There are no reminder emails or automated database integration tests.
- `client/src/App.jsx` is a large file (577 lines) and should be split into smaller components.

## AI development experience

I used the Code0 VS Code extension with the Copilot provider as a development assistant. I reviewed its suggestions, made design decisions independently, and verified the resulting behavior instead of treating generated output as automatically correct.

1. **Schema and project structure**
   - **Prompt:** Suggest a folder structure and User and Renewal schemas, and explain each field.
   - **Code0 assisted with:** The initial schemas, indexes, and a layered folder structure.
   - **My verification and outcome:** I reviewed the proposed fields and removed `role`, `timezone`, `purchaseDate`, and the `expired` status because they were outside the intended product design.
2. **Authentication and renewal API**
   - **Prompt:** Build authentication and user-scoped renewal CRUD with validation.
   - **Code0 assisted with:** Express routes, Mongoose models, JWT middleware, error handling, and validator tests.
   - **My verification and outcome:** I ran `npm test` (8 tests passed) and, during initial development, confirmed the server connected to MongoDB after correcting my local environment configuration. At the final recheck, MongoDB Atlas rejected this environment because its IP was not allowlisted.
3. **Model correction**
   - **Prompt:** The Renewal model doesn't match my design; use my exact fields.
   - **Code0 assisted with:** Updating the model, validators, routes, and tests to align with the specified renewal fields.
   - **My verification and outcome:** I identified the mismatch while reviewing Code0's summary. After the correction, all 8 backend tests passed.
4. **Frontend workflows**
   - **Prompt:** Build register, login and dashboard screens with CRUD and filters.
   - **Code0 assisted with:** The React screens, Fetch API integration, and Vite API proxy.
   - **My verification and outcome:** I ran the frontend production build and lint successfully, then tested the browser workflows, renewed-item behavior, and empty form behavior.
5. **Greeting fix and project documentation**
   - **Prompt:** Fix the greeting spacing and write the README.
   - **Code0 assisted with:** Trimming the displayed name and drafting the README, including known limitations.
   - **My verification and outcome:** I checked the dashboard in the browser with a name containing surrounding spaces; it displayed `Hi Prashant Kumar` without the extra spaces. I also ran the backend tests, frontend build, and frontend lint successfully. I did not run database-backed signup or renewal CRUD tests; the automated suite covers validators and HTTP behavior, and the final live Atlas connection attempt was blocked by its IP allowlist.
