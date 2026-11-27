# INDFLIXS OTT

Premium black-and-gold OTT storefront with a responsive HTML/CSS/JavaScript frontend, Express API, and MySQL schema. The included catalogue is fictional demo content. Payments, licensed playback, live streams, downloads, and DRM are not connected.

## Requirements

- Node.js 20 or newer and npm
- MySQL 8.0 or newer

## 1. Install dependencies

From the project folder, run:

    npm install

## 2. Configure environment

In Windows PowerShell, copy `.env.example` to `.env`:

    Copy-Item .env.example .env

Or in Windows Command Prompt:

    copy .env.example .env

Then set `DB_PASSWORD` in `.env` to the MySQL account password. Keep `.env` private and do not commit it.

## 3. Create the database and demo content

In MySQL Workbench, open `database/schema.sql` and run the full script. It creates the `indflixs_ott` database, tables, 14 fictional demo titles, and three sample membership tiers.

Alternatively, from Windows Command Prompt with the MySQL client installed:

    mysql -u root -p < database/schema.sql

If your MySQL account has a different name, replace `root` with your account. Set the same connection details in `.env` (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).

## 4. INDFLIXS logo

The latest supplied INDFLIXS Entertainment logo is included at `public/assets/indflixs-entertainment-logo.png` and appears in the header and footer. The source image is preserved, with CSS framing to fit the navigation. The earlier logo is retained at `public/assets/indflixs-logo.jpeg`.

The Home hero contains three locally stored cinematic backgrounds in `public/assets/cinematic/`, changing every 6.5 seconds with a soft fade and slide. Use arrows, story indicators or a horizontal swipe to choose a story; Play/Details follow the selected title. The pause control stops automatic rotation. Rotation also pauses for mouse hover, keyboard focus, hidden browser tabs, other catalogue views, or open dialogs. Reduced-motion preferences disable autoplay initially.

The cinematic images were created with built-in image generation, then compressed as JPEGs for the website. The full prompt set and asset paths are recorded in `design/cinematic-artwork.json`. No external image service is required at runtime.

All 14 demo catalogue titles have individual portrait artwork in `public/assets/posters/`, replacing the earlier abstract silhouettes. Poster artwork is selected by title slug, so it works with both the built-in demo catalogue and the MySQL seed. The same imagery is used in detail/player previews, with the existing wide hero backgrounds used where available. New admin titles without bundled artwork show a typographic cover in their chosen colour theme. Full poster prompts and source records are in `design/poster-artwork.json`; the artwork was created with built-in image generation and stored locally as optimized JPEGs.

## 5. Create the first administrator

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`, then run:

    npm run admin:create

The script hashes the password and creates or promotes the account to administrator. Remove those three variables from `.env` after setup.

## 6. Run the application

    npm start

Open `http://localhost:3000`. By default the Node.js server listens on this computer only (`127.0.0.1`), so the site is not published to the internet or other devices on your network. For automatic server restarts while editing, use `npm run dev`.

For a read-only visual preview, `public/index.html` can also be opened directly in a browser because the page assets use relative paths. Sign-in, profiles, MySQL-backed watchlists, API calls, and Studio require `npm start` and `http://localhost:3000`.

The storefront can be browsed without a working database using its local demo catalogue. Registration, sign-in, profile syncing, watchlist syncing, and Studio content management require the configured MySQL database. The API health endpoint is `http://localhost:3000/api/health`.

## Included features

- Home, Movies, Web Series, Romance, Kids, Live Shows, and My List views
- Search, mood filters, responsive content cards, detail sheets, and a player interface
- Local browser watchlist and profile selection, with API-backed account/profile/watchlist endpoints
- Sign-up, sign-in, sign-out, hashed passwords, secure HTTP-only session cookies, and login throttling
- Three sample membership tiers with a clearly marked no-charge checkout placeholder
- Admin-only title listing, creation, editing, publishing, and removal through the Studio form/API
- Parameterized MySQL queries, input validation, same-origin checks, security headers, and environment-based secrets

## Upcoming slate and languages

The 14 bundled artwork slots display `INDFLIXS Upcoming` with the supplied INDFLIXS Entertainment logo on every poster. These are programme previews: dates, cast and audio options are not yet confirmed. Existing artwork slugs and watchlist IDs are preserved.

The Languages button and language shortcuts support Hindi, English, Tamil, Telugu, Bhojpuri, Kannada and Marathi. They filter content, retain the choice in this browser, and combine with category, genre, search and My List. This is a content-language selector; it does not translate the entire interface or add audio tracks to media.

`public/catalog-data.js` is shared by the browser and Express to keep preview names and language metadata consistent. `GET /api/languages` lists the seven supported languages; `/api/catalog?language=Marathi` filters API results. Studio can assign multiple content languages and an upcoming/released status. Language metadata is stored in the existing tags column, so no schema alteration is needed.

Fresh databases use the updated seed in `database/schema.sql`. If you already imported the earlier demo seed, optionally run `database/2026-11-27-upcoming-languages.sql` in MySQL Workbench. It only updates the bundled preview slots whose names are still demo/upcoming names and have no playback source. No live database migration is run automatically during deployment.

## API overview

- `GET /api/health`, `GET /api/catalog`, `GET /api/catalog/:id`, `GET /api/plans`
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/profiles`, `POST /api/profiles`
- `GET /api/watchlist?profileId=...`, `POST /api/watchlist`, `DELETE /api/watchlist/:titleId?profileId=...`
- `POST /api/subscriptions/checkout` returns an integration-required response and never charges a card
- Admin only: `GET /api/admin/titles`, `POST /api/admin/titles`, `PUT /api/admin/titles/:id`, `DELETE /api/admin/titles/:id`

## Integration notes

- Playback URLs are accepted only over HTTPS. The player shows an integration-ready placeholder when a title has no playback URL. Add a licensed provider, signed playback URLs, DRM, access checks, and storage/transcoding before offering real streams.
- The checkout endpoint is intentionally a placeholder. Connect a payment provider, verify payment webhooks server-side, and activate subscriptions only after provider confirmation.
- Plan pricing is illustrative and no payment is taken. Adjust the seeded values and local copy before launch.
- Sessions are stored as hashed random tokens in MySQL and expire after 12 hours. Use HTTPS in production, set `NODE_ENV=production`, and configure `TRUST_PROXY=true` only behind a trusted proxy.
- The login throttle is process-local. Use a shared rate-limit store for multiple server instances. Add email verification, password reset, MFA, audit logging, and a managed secrets process before production use.
- The app is an integration-ready foundation, not a production streaming service.

## Quick checks

    npm run check

## Deploy on Vercel

`vercel.json` selects the Express preset and checks the JavaScript before deploying. Node.js 24.x is pinned to match the local runtime. `server.js` exports the Express request handler directly; the local port listener is disabled in Vercel. The `public/` directory contains only browser assets, which Vercel serves through its CDN. The home route is rewritten to `index.html` so viewing the storefront does not require a database connection.

Deploy from this project folder with an authenticated Vercel CLI:

    npx vercel link --yes --project indflixs-entertainment-ott --scope tech-glopixs
    npx vercel --prod --scope tech-glopixs

The existing project is `tech-glopixs/indflixs-entertainment-ott`. Keep `.vercel/` and `.env*` files private; `.env.example` is safe to commit.

For account features, configure a hosted MySQL database in Vercel's Production environment: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`. A `127.0.0.1` database on your PC cannot be reached by the deployed app. Run `database/schema.sql` on that hosted database before using login, registration or Studio. The demo storefront and local browser watchlist work without a connected MySQL database. Billing and licensed playback remain unconnected foundations.

Use `/api/status` to verify the Express function is running without querying MySQL. `/api/health` checks the database separately and returns a clear 503 setup response when it is unavailable.

