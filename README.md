# Voice of Light Chorale

Full-stack choir portal and public website. The public site is built with React, Vite, and Tailwind; the API uses Express, Mongoose, and MongoDB. The intended hosting split is Netlify for the client and Vercel for the API. Keep the existing Render API available until the Vercel deployment and production workflows are verified.

## Capabilities

- Public home, about, events, gallery, blog, contact, Our Music, Join Us, and ID verification routes.
- Member login, registration review, profile editing, attendance history, dues history, portrait ID card, and a private choir library.
- Admin member and attendance tools, registration approvals, blog publishing, content library uploads, payment records, and ID-card revocation/reissue.
- Private file delivery for profile and audition photos, audition recordings, and library materials; public content is filtered to explicitly approved and consented items.
- Development-only payment simulation. A real payment provider and verified callbacks are not configured; production simulation is disabled.

The project does not yet include the complete community feed, full calendar/RSVP workflow, single-use applicant invitation workflow, multi-track synchronised player, setlists, or all requested public editorial sections. See [PRODUCTION_UPGRADE.md](PRODUCTION_UPGRADE.md) for the audited status and release blockers. Do not treat this branch as a complete production release.

## Local Setup

Requirements: Node.js 20 or newer, npm 10 or newer, and a local MongoDB service.

```powershell
npm install
Copy-Item server/.env.example server/.env
```

For local development, set `MONGO_URI=mongodb://127.0.0.1:27017/voice_of_light_dev`, a local-only random `JWT_SECRET`, `CLIENT_URL=http://127.0.0.1:5173`, and matching local `CORS_ORIGINS`. Set `VITE_API_URL=http://127.0.0.1:5000/api` in `client/.env.local`.

Start the client and API:

```powershell
npm run dev
```

Client: <http://127.0.0.1:5173> | API health: <http://127.0.0.1:5000/api/health>

The server does not create production credentials. Register a member through the site, then approve that pending registration with an existing admin account. To create local synthetic accounts, the seed tool requires an isolated local database named `voice_of_light_dev` (or a test database), `SEED_ALLOW_DESTRUCTIVE=true`, and all four `SEED_ADMIN_*` and `SEED_MEMBER_*` variables. It clears collections in that named database. Never point it at production or a database containing real data.

## Checks

```powershell
npm run lint
npm test
npm run build
```

Integration tests require local MongoDB. They create a uniquely named `voice_of_light_test_*` database and private upload directory, then remove only those test resources.

## Deployment Configuration

### Netlify Client

- Build command: `npm run build`.
- Publish directory: `client/dist`.
- Environment: `VITE_API_URL=https://<vercel-api-project>.vercel.app/api`.
- `client/public/_redirects` preserves React Router URLs.

### Vercel API

- Create a separate Vercel project from this repository with Root Directory `server`; this repository is an npm-workspaces monorepo.
- The Express entry point is `server/src/index.js`. Vercel auto-detects the default-exported Express app; `server/vercel.json` sets a 60-second function limit.
- Set `HOSTING_PROVIDER=vercel` in the Vercel API project so runtime validation enforces Vercel's payload limit.
- Configure the API variables below in the Vercel project. Do not put server secrets in Netlify or Git.
- Set `CLIENT_URL` and `PUBLIC_APP_URL` to the HTTPS Netlify/custom-domain origin. Set `CORS_ORIGINS` to the exact HTTPS client origins. Add preview origins only when intentionally testing a Vercel preview.
- After deploying the Vercel API, set Netlify `VITE_API_URL` to the Vercel API URL plus `/api`, then rebuild the client.

Configure these server variables in Vercel, not in Git:

- `NODE_ENV=production`, `HOSTING_PROVIDER=vercel`, `MONGO_URI`, `JWT_SECRET` (unique random value, at least 32 characters), `CLIENT_URL`, `PUBLIC_APP_URL`, `CORS_ORIGINS`.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` for durable private uploads.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_FROM` for password-reset email.
- `MAX_FILE_SIZE_MB` (1 to 4 on Vercel; 1 to 20 on local/Render), `MONTHLY_DUE`, and the verified `ORGANIZATION_*` details used by public pages.
- Payment-provider variables are not sufficient by themselves: gateway checkout and signed webhook verification still need implementation before online payments are enabled.

Production startup fails closed when the required database, HTTPS, SMTP, durable-media, or JWT configuration is missing. Do not enable simulated payments in production. API requests establish or reuse a cached MongoDB connection; uploads must use Cloudinary because function filesystems are not durable. The API proxies private files through the function, so Vercel uploads/downloads are capped at 4 MB to stay below its default 4.5 MB request/response payload limit; larger files need direct-to-Cloudinary transfers. Configure CORS only for the deployed Netlify origin(s).

## Data Safety and Rollback

No live database or upload migration has been run by this work. The Mongoose schema changes are additive; do not rely on a Git branch as a data backup.

Before any approved production migration or release:

1. Record the exact database, MongoDB cluster, Render service, Vercel API project, Netlify site, and Cloudinary account being targeted. Confirm each target with an authenticated read-only check first.
2. Take a dated MongoDB backup outside this repository using the provider's snapshot/export facility or `mongodump --archive --gzip`. Keep the archive encrypted and access-controlled; never commit it or put credentials in a command history.
3. Back up uploaded files or confirm the Cloudinary account's recovery/export procedure. Test database restoration to a separately named staging database and media retrieval with a staging account before changing production.
4. For rollback, keep Render running during the Vercel cutover. Restore Netlify's previous `VITE_API_URL` and redeploy its prior artifact to route traffic back to Render. Keep the database and Cloudinary configuration unchanged; restore the pre-release database snapshot only if a data migration requires it. Avoid overwriting newer production data without a separately approved recovery plan.

The Vercel adapter is included on the feature branch, but no Vercel project configuration, environment variables, live data, or production deployment has been changed.
