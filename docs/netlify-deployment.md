# Deploy MIDI on Netlify with Neon and Google login

The repository includes `netlify.toml` and `netlify/functions/api.js`. Netlify serves the frontend from `src/front-end` and rewrites `/api/*` to the backend function. Account information, sessions, registrations, game histories and leaderboards all use your existing Neon database.

## Deploy from GitHub

1. Run `npm install` locally to install the new `serverless-http` dependency and update your lockfile if you use one. Commit the project changes and push them to GitHub. Never commit `.env`.
2. In [Netlify](https://app.netlify.com/), choose **Add new project → Import an existing project → GitHub** and select this repository.
3. Use these settings (the configuration file also supplies them):

   | Setting | Value |
   | --- | --- |
   | Base directory | Leave empty: repository root |
   | Build command | `node --check server.cjs` |
   | Publish directory | `src/front-end` |
   | Functions directory | `netlify/functions` |
   | Node version | `24` |

4. Choose the production project name. Your site will have an HTTPS address such as `https://midi-lan-demo.netlify.app`.
5. In **Project configuration → Environment variables**, add the following private settings. Make them available to Functions in the Production deploy context. If your dashboard does not offer scope selection, use its default all-scopes setting.

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Your existing Neon pooled PostgreSQL connection string |
   | `APP_ORIGIN` | The exact production HTTPS origin, with no trailing slash |
   | `GOOGLE_CLIENT_ID` | Your Google Web application client ID |
   | `GOOGLE_CLIENT_SECRET` | Your Google client secret |
   | `COOKIE_SECURE` | `true` |

6. Deploy again after saving the environment variables. Do not copy localhost's `APP_ORIGIN`, `HOST`, or `PORT` into the Netlify settings.

The backend returns a setup message if `DATABASE_URL` or `APP_ORIGIN` is absent. It does not create an ephemeral SQLite account database on Netlify. Static files are published without `.env`, the local database, or server source.

## Connect Google to the deployed address

In **Google Cloud Console → Google Auth Platform → Clients**, open your existing Web application client and add this **Authorized redirect URI**, using your actual hostname:

```text
https://midi-lan-demo.netlify.app/api/auth/google/callback
```

Keep the localhost callback too if you still test locally. A matching JavaScript origin is not required for this server-side flow. The hostname must exactly match `APP_ORIGIN`; use the production URL when testing Google sign-in, rather than a deploy-preview URL.

In Google's Audience settings, add the people testing your project as test users while the OAuth app is in testing, or complete Google's publishing steps for your intended audience.

## Verify after deployment

1. Open `/api/auth/google/status` on the deployed site. The response should include `"enabled": true`.
2. Open `/html/account.html`, sign in with Google, and check that the account page loads.
3. Save a profile, register for a tournament, and finish a web game. Check profile history and the public leaderboard.
4. Inspect the `midi.users`, `midi.registrations`, and `midi.web_game_results` tables in Neon to confirm storage.

Pointing deployment at the same Neon database preserves records already stored there. Records that remain only in SQLite must first be migrated using `npm run migrate:neon`, then `npm run migrate:neon -- --apply` after reviewing the preview and stopping the local website. The migration keeps the local database and does not copy active sessions.

## Troubleshooting

- **Account services need configuration:** set `DATABASE_URL` and `APP_ORIGIN`, then redeploy.
- **Open the configured website address:** use the exact production URL listed in `APP_ORIGIN`.
- **redirect_uri_mismatch:** fix Google's authorized callback URI, including HTTPS and the full `/api/auth/google/callback` path.
- **API returns HTML or 404:** deploy from the repository root with `netlify.toml` and the function, rather than uploading only the frontend folder.
- **Build reports a lockfile mismatch:** run `npm install`, commit the updated `package-lock.json`, then redeploy.
- **Google denies access while testing:** add that Google account under Audience → Test users.

Reference: [Netlify function and API rewrite setup](https://docs.netlify.com/build/frameworks/framework-setup-guides/express/).
