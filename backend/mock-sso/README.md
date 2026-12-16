# Local mock SSO

This development server uses the backend dependencies and token helper. It runs as a separate process on loopback port 5174. Only the three sample IDs below are accepted. Never enter an organization password or use a production key or database.

## Start locally

Use a development Sybase database with the migration procedures, HR view and sample rows installed. The MySQL Docker seed does not supply the Sybase eligibility procedure. Install the backend and frontend packages with npm if needed.

Set `NODE_ENV=development` and `DB_DIALECT=sybase` in `backend/.env`. If the local `SSO_SECRET_KEY` is missing, generate a value with the command below and set it in that file. Both Node processes read the same file. Keep the key out of the frontend.

```sh
node -e "console.log(require('node:crypto').randomBytes(12).toString('base64url'))"
```

Run these commands in separate terminals from the repository root.

```sh
npm --prefix backend start
npm --prefix backend run mock:sso
npm --prefix frontend/cms-frontend run dev -- --host localhost --strictPort
```

Open [CMS login](http://localhost:5173/login), select **ISRO SSO Login** and launch the [mock portal](http://localhost:5174/). Vite defaults to this portal in development. Remove any conflicting `VITE_SSO_PORTAL_URL` override or set it to `http://localhost:5174`. Use **DemoOnly!** for all three accounts.

| Employee ID | Expected result with the Sybase seed |
| --- | --- |
| `P000001` | Opens the employee portal |
| `P000008` | Prompts for a default canteen on first use |
| `C000001` | Passes the mock login, then CMS rejects the contractor as ineligible |

Submitting the canteen form writes a real registration to the configured development database. Future logins for that employee go directly to CMS. To preview the form without registering, choose **Back to login**.

## How it works

The portal redirects to the fixed CMS callback at `http://localhost:5173/sso/callback` with a five-minute encrypted token. CMS removes the token from browser history and checks eligibility via `CMSCHKEMP`. First-time users receive active canteens and a 15-minute registration token. The registration token stays in memory and cannot access normal CMS routes. Refreshing the form requires a new SSO sign-in.

Run `npm --prefix backend run test:sso` for isolated portal, crypto and CMS route tests. These tests stub database repositories and skip the database seed setup.

For an external portal, configure the frontend build with `VITE_SSO_PORTAL_URL` and the backend with the matching 16-byte `SSO_SECRET_KEY`. Keep the mock stopped outside development.
