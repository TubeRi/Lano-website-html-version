# Google sign-in and Neon setup

The website can use Google sign-in for account creation and returning users. A first successful sign-in creates a user and a Google identity in the database. Repeat sign-ins reuse that user. Profiles, tournament registrations, sessions and game scores use the same database.

## 1. Create a Neon database

1. Sign in at [Neon](https://console.neon.tech/) and create a project. Choose a region near your users, for example Frankfurt.
2. Select **Connect** and copy the PostgreSQL connection string for your database. Keep it private.
3. Copy `.env.example` to `.env` in this repository. Put the connection string in `DATABASE_URL`.

The server creates its tables in a separate `midi` schema. It validates the database TLS certificate. It never sends your connection string to the browser. Startup fails if a configured Neon connection fails, so data is never silently written to a different database.

With an empty `DATABASE_URL`, the server continues using `data/accounts.sqlite`. Switching to Neon starts with a separate database: existing local users, registrations and scores are **not automatically migrated**. Keep the SQLite file as a backup. Migrate existing data before switching a website that already has real users.

## 2. Create Google OAuth credentials

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. In **Google Auth Platform**, configure Branding, Audience and Data Access for sign-in using `openid`, `email` and `profile`. Add your own account as a test user while the app is in testing.
3. Create an OAuth client with application type **Web application**.
4. Add this exact authorized redirect URI for local development:

   `http://localhost:3000/api/auth/google/callback`

5. Put the client ID and client secret into the server's `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
6. Set `APP_ORIGIN=http://localhost:3000`. Open the site using that exact address, rather than `127.0.0.1`, to match the redirect URI.

For deployment, set `APP_ORIGIN` to your real HTTPS origin without a trailing slash and register `https://YOUR-DOMAIN/api/auth/google/callback` in Google. Configure the environment variables in your hosting provider's secret settings. HTTPS automatically enables Secure cookies. Finish Google's audience/publishing requirements before making sign-in available to everyone.

## 3. Install and start

```powershell
npm install
npm test
npm start
```

Open `http://localhost:3000/html/account.html`. The Google button becomes available when the Google settings are configured. The OAuth credentials and Neon credentials must stay on the backend, outside `src/front-end`. Never commit `.env`.

## 4. Check the connection

- Sign in with Google using a new email. Your account dashboard should open.
- In Neon's SQL Editor run `SELECT id, email, created_at FROM midi.users;` and `SELECT user_id, created_at FROM midi.google_accounts;`.
- Sign out and sign in again. There should still be one user for that Google identity.
- An existing email/password user must first log in with their password and use **Connect Google account** on the dashboard. The Google email must match. Email matching alone never links accounts.
- Register for a tournament and save your profile to check the complete account flow.

## Authentication behavior

Google uses an authorization-code flow with browser-bound, single-use state, S256 PKCE and a nonce. The backend verifies Google's ID token using Google's authentication library, requires a verified email, and identifies the Google account using its stable `sub` claim. No Google access tokens, refresh tokens or passwords are stored. Sessions use random tokens in HttpOnly, SameSite cookies, with token hashes in the database.

The local automated tests cover account creation/reuse, explicit linking, rejected identity claims, state expiry/replay, redirect restrictions and missing configuration. A live Google/Neon sign-in still requires your own credentials and database.

References: [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect), [Google OAuth client library](https://cloud.google.com/nodejs/docs/reference/google-auth-library/latest/google-auth-library/oauth2client), [Neon Node.js connection guide](https://neon.com/docs/guides/node).
