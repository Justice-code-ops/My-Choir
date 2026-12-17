# Setup and Release Guide

## Local Development

Install Node.js 20+ and npm 10+, start local MongoDB, then from the repository root:

```powershell
npm install
Copy-Item server/.env.example server/.env
```

Edit `server/.env` for local use. Use a database named `voice_of_light_dev`, a strong local-only JWT secret, and local client/CORS URLs. Create `client/.env.local` with `VITE_API_URL=http://127.0.0.1:5000/api`.

Run both services with `npm run dev`. The client is normally at `http://127.0.0.1:5173`, and the API health endpoint is `http://127.0.0.1:5000/api/health`.

Available checks:

```powershell
npm run lint
npm test
npm run build
```

`npm test` connects only to a unique local `voice_of_light_test_*` database and its matching temporary uploads directory. It removes those isolated resources after the run. It does not migrate or clear `voice_of_light` or any live database.

## Local Synthetic Seed

The seed script is destructive within its target database. It refuses production, non-local hosts, and database names outside `voice_of_light_dev`, `voice_of_light_development`, or `voice_of_light_test*`. It also requires explicit confirmation and non-default account credentials:

```powershell
$env:MONGO_URI = "mongodb://127.0.0.1:27017/voice_of_light_dev"
$env:SEED_ALLOW_DESTRUCTIVE = "true"
$env:SEED_ADMIN_EMAIL = "admin@example.test"
$env:SEED_ADMIN_PASSWORD = "use-a-unique-local-password"
$env:SEED_MEMBER_EMAIL = "member@example.test"
$env:SEED_MEMBER_PASSWORD = "use-another-unique-local-password"
npm run seed
```

Only run this after verifying the local database target. Never use these synthetic records or accounts in production.

## Netlify Client

- Base directory: repository root.
- Build command: `npm run build`.
- Publish directory: `client/dist`.
- Environment variable: `VITE_API_URL=https://<your-vercel-api>.vercel.app/api`.
- `client/public/_redirects` sends client-side routes to the SPA entry point.

Set the exact Netlify URL (or approved custom domain) in the Vercel API CORS allowlist. Keep all API secrets on Vercel only.

## Vercel API

Create a separate Vercel project for the API from this npm-workspaces repository and set its Root Directory to `server`. The Express app is exported from `src/index.js`; Vercel detects it as a single serverless function. The included `server/vercel.json` sets a 60-second function limit. No custom start command or output directory is needed. Set `HOSTING_PROVIDER=vercel` and configure the following in the Vercel project without committing secrets:

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Not required by Vercel; only used by local/Render listeners |
| `MONGO_URI` | Production MongoDB connection string |
| `JWT_SECRET` | Unique random secret, 32+ characters |
| `CLIENT_URL` | HTTPS Netlify URL |
| `PUBLIC_APP_URL` | HTTPS public site URL used in emails and QR verification |
| `CORS_ORIGINS` | Comma-separated HTTPS origins only |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Real password-reset email delivery |
| `SMTP_FROM` | Optional verified sender; defaults to the configured choir email |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Durable private profile, audition, and library uploads |
| `MAX_FILE_SIZE_MB` | Upload and retrieval limit; use 1 to 4 MB on Vercel, 1 to 20 MB on local/Render |
| `MONTHLY_DUE` | Choir-approved monthly dues amount |
| `ORGANIZATION_NAME`, `ORGANIZATION_EMAIL`, `ORGANIZATION_PHONE`, `ORGANIZATION_LOCATION` | Verified public contact details |

The default public contact email is `voxluminachorale@gmail.com`. Add official social URLs only after they are verified. Vercel function filesystems are not durable; production uploads require Cloudinary. This API proxies private files through the function, so keep `MAX_FILE_SIZE_MB` at 4 or below on Vercel to stay within its default 4.5 MB request and response payload limits. Larger media require a direct-to-Cloudinary upload and delivery flow. Production startup intentionally fails if durable upload, SMTP, HTTPS, CORS, MongoDB, or JWT settings are absent or unsafe. The Express app establishes a MongoDB connection on requests and caches it per warm function instance.

Choose a Vercel function region near the MongoDB cluster to limit database latency. Deploy the API to a Vercel preview first and verify `/api/health`, registration, login, password-reset email, private photo delivery, and Cloudinary uploads. Then set Netlify's `VITE_API_URL` to the Vercel API origin plus `/api`, rebuild the Netlify client, and verify its browser requests and CORS behavior. Keep Render running during the cutover. Do not point production Netlify traffic at Vercel until the preview and required production variables are verified.

Online payment gateway checkout and signed webhook handling are not implemented. Development simulation cannot run in production. Do not report or record simulated transactions as real payments.

## Release Safety

No live database migration, Vercel project configuration, environment-variable change, or production deployment has been performed. The new schema fields are additive, but the production database and Cloudinary account still need owner-verified backups before a release. The feature branch exists in GitHub; a branch push is not a production deployment.

Before an approved deployment, verify the exact Vercel API project, existing Render service, Netlify site, MongoDB cluster/database, and Cloudinary account. Export an encrypted MongoDB archive and back up the upload provider outside the repository. Restore the database to an isolated staging database and verify file reads before any production change. For rollback, restore Netlify's previous `VITE_API_URL` and redeploy its prior artifact to route traffic back to Render; keep Render available through the rollback window. Restore the snapshot only when a migration requires it, and follow the media provider's recovery procedure. Never use a Git reset or branch switch as data recovery.

## Current Production Gaps

- Configure real SMTP and send/verify a password reset through the deployed service.
- Configure Cloudinary and verify private upload, access, deletion, and recovery from Vercel.
- Implement a real payment provider with signed callback/webhook verification.
- Supply approved choir photography, performance recordings, verified history and leadership details, rehearsal venue/schedule, and official social links.
- Complete remaining community, calendar, invitation, setlist, and full editorial workflows listed in `PRODUCTION_UPGRADE.md`.
