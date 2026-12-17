# Production Upgrade Tracker

## Scope and Guardrails

- Branch: `feature/production-upgrade`
- Starting commit: `5e04df8485c32c2af1056bc883a283f3e3d21c04`
- Baseline worktree: clean; baseline lint and client production build pass.
- No live database, upload store, paid service, GitHub remote, or deployment will be changed by this task.
- Use only isolated/local services and synthetic records for verification. Do not run migrations against an unverified target.

## 1. Preserve Existing Work

- [x] Read repository instructions; no `AGENTS.md` files were present.
- [x] Record starting branch, commit and status.
- [x] Create and verify `feature/production-upgrade` without changing the original `main` branch.
- [x] Keep all work on this branch; never discard unrelated changes.
- [x] Verify final diff contains no secrets, generated build output or unrelated changes; `git diff --check` is clean. The local `.env` files and generated `dist` output are ignored/untracked.

## 2. Audit, Fix and Track

- [x] Map React/Vite client, Express/Mongoose API, routes, auth roles, uploads, public CMS and Netlify/Render environment templates.
- [x] Run baseline `npm run lint` and `npm run build` successfully.
- [x] Map existing public/member/admin routes, auth roles, API groups, upload paths, core models and Netlify/Render environment templates.
- [x] Fix verified public event/detail, gallery and announcement visibility leaks; remove static public upload hosting.
- [x] Restrict member search to approved, opted-in directory profiles and minimal fields; add per-member photo opt-in.
- [x] Add protected, private/no-store photo delivery and actual image signature verification for new profile uploads.
- [x] Add opaque ID references, minimal verification output, rate limits, admin revoke/reissue endpoints, token revocation on logout/password change, and auth/contact rate limits.
- [ ] Complete the full CRUD, permissions, form, caching, race, layout, accessibility and failed-request audit; regressions cover the changed auth, media, ID, and payment surfaces.
- [x] Remove the public fallback/demo presentation from the home page; featured media and events come from approved persisted content and have loading/empty states.
- [x] Retest the changed security, library, and application workflows in isolated integration tests.

## 3. Membership ID Card

- [x] Implement portrait card at 54:86 on screen, print dimensions, PNG and browser PDF print path; preserve logo and membership details.
- [x] Diagnose the verified local photo cause and replace direct URL fetch with authenticated blob loading; new Cloudinary profile uploads use authenticated delivery.
- [ ] Confirm legacy Cloudinary images are private (requires approved account-side access-mode migration; no credentials or live change available).
- [x] Add per-account authenticated image loading, retry and genuine no-photo states; block exports on saved-photo/logo errors and await decoded assets/fonts.
- [x] Use 256-bit random revocable QR references with minimal verification response; integration tests cover active, revoked, rotated and invalid references.
- [ ] Visually test 20 open/close cycles, cold loads, slow/failing/replaced/missing photos, account switching, print/PDF/PNG dimensions and actual QR scans.

## 4. Private Community

- [ ] Persist member-owned text/image posts with edit/delete, comments/replies, reactions/likes and mentions.
- [ ] Show permitted identity and timestamps; add search, filters, paging, notifications and live updates where supported.
- [ ] Add abuse reports, pinned announcements and leader moderation.
- [ ] Enforce ownership and moderation permissions in API and storage; test two-member isolation.

## 5. Library and Practice

- [x] Admin library upload/edit/replace/remove for supported documents, images, audio and video; metadata includes category/event, composer, voice part, and media group.
- [x] Add replacement file version history, searchable titles, voice/category/type filters, authenticated previews/downloads, and file size/version metadata.
- [x] Add member library search, voice/category filters, pagination, secure previews and downloads; server filters public/member visibility and protects direct file URLs.
- [ ] Add folders, favourites, recent uploads, complete composer/tag/date/uploader search, and uploader display.
- [x] Native browser audio/video controls provide seeking.
- [ ] Add repeat controls and full-screen practice with reflowable text, zoom, theme, and controllable auto-scroll.
- [ ] Organise SATB practice tracks and director-managed ordered setlists linked to events.
- [ ] Add synchronized multi-track public listening, solo/mute/mix controls and single-track fallback.
- [x] Public library media requires published, approved, and consent-confirmed state; unpublishing removes public access through list and file endpoints.

## 6. Member Portal

- [ ] Personalised dashboard: next rehearsal/events, announcements, recent materials, attendance, community, opt-in birthdays, ID and setlists. Profile information now refreshes from the API and library access is linked.
- [ ] Calendar: event visibility/time zone, RSVP, reminders, export, linked materials.
- [ ] Attendance history and leadership summaries; no public rankings.
- [ ] Searchable directory UI with voice-part filters; server-side opt-in privacy controls are implemented.
- [ ] Opt-in birthday visibility/wishes; never expose birth year.
- [ ] Notification centre with unread/read, mark-all and preferences.
- [ ] Private albums, accessible viewer, optimized media and per-item publication approval.

## 7. Public Website

- [x] Public `/` and navigation: Home, About, Our Music, Gallery, Events, Join Us, Contact Us, Member Login; dashboard link when signed in. Netlify SPA fallback added.
- [ ] Mobile-first real choir image/video hero, supplied copy, key calls to action, music, events, gallery, testimonials and verified stats. Supplied copy, calls to action and live sections are wired; only a logo asset exists, so real performance photography/video, testimonials and verified metrics remain unavailable.
- [ ] CMS-driven verified history, Christian mission/values, repertoire, leaders, achievements and timeline. About copy no longer invents history or repertoire; leadership is shown only when approved records exist.
- [ ] Approved music, playlists, Song of the Week, singing list, consenting spotlight and approved testimonials.
- [ ] Voice-part audio guidance with welcoming beginner pathway. A beginner-friendly voice-part explanation and “Not sure” application choice are present; approved voice examples are not available.
- [ ] Public albums with accessible full-screen viewing and filters.
- [ ] Only public events; registration, directions, countdown and calendar export.
- [ ] Contact details/FAQs, consent-based newsletter, visit and event-request forms; leader request inbox.

## 8. Membership Journey

- [x] Explain the choir purpose, voice parts, beginner pathway, contact/rehearsal visit and FAQs; verified rehearsal schedule/location still need admin-supplied details.
- [ ] Multi-step, accessible application with progress, validation, idempotency and confirmation. Current registration is single-page with validation and duplicate-email protection.
- [x] Collect applicant contact/location, voice part including Not Sure, experience, instrument, motivation, availability, optional private audio, and explicit processing consent.
- [ ] Confidential reviewer workflow: search/filter, details and private audition playback are implemented in Approvals; internal notes, audition scheduling, and the full five-stage status lifecycle remain.
- [ ] Secure expiring single-use approval invites; prevent duplicate accounts; application alone never grants member access.

## 9. Publishing Controls

- [ ] Manage all public sections, media, history, leaders, FAQs, announcements, events, music, albums, applications, enquiries and subscriptions. Admin Blog and Library work; the rest of the CMS/inbox workflows remain.
- [x] Blog and library content default private/unpublished; public blog, announcement, gallery and music endpoints require explicit approval and consent. Broader previews and CMS publishing controls remain.
- [ ] Ensure unpublishing removes public site/feed/cache access.
- [ ] Never invent content; hide empty public sections and guide editors.

## 10. Security, Design and Performance

- [ ] Test visitor/applicant/member/director/admin access for every resource, API, export and file URL. Visitor/member/admin boundaries are regression-tested for directory, photos, content, auditions, ID verification, and payment simulation; broader resource coverage remains.
- [x] Validate uploaded byte signatures, enforce file sizes/types, private file delivery, session revocation, rate limits, production environment requirements, and server-side publication/ownership checks on covered surfaces.
- [ ] Add a formal versioned migration path, constraints and complete indexes. Schema additions are additive; no migration or live data change was run. Backup/restore and rollback instructions are documented but not tested against production data.
- [ ] Consistent brand, responsive light/dark themes, motion preferences, keyboard/focus, contrast, labels and captions.
- [ ] Loading/retry/empty/error/404 states; destructive confirmations; no overlapping content.
- [ ] Optimize images, lazy loading, queries, cache, bundle and rendering for low-end/mobile networks.
- [ ] PWA only where safe; explicitly selected offline materials isolated per account and cleared on logout; never cache sensitive pages.
- [ ] SEO metadata, canonical/social cards, favicon, sitemap/robots and exclude private routes from indexing. Base description/Open Graph/logo and robots exclusions are added; canonical domain and sitemap need the owner-approved production URL.

## 11. Verification

- [x] Run lint, server source syntax checks and production client build successfully.
- [x] Add isolated HTTP regressions for public visibility, private photos/directory, private library upload/download, applicant consent and audition access, ID verification lifecycle, logout token revocation, and production payment simulation guard; 7/7 pass on a uniquely named synthetic DB.
- [ ] Add broader workflow tests for remaining member, admin, media and application features.
- [ ] Browser and visual checks at phone, tablet and desktop; slow/offline/interrupted requests, refresh, retries and expired sessions.
- [ ] Visitor join/contact/event flow, application review/invite/login and rejected/unauthorized exclusions.
- [ ] Two-member community, moderation, file permissions, library/practice, setlists, RSVP, attendance, notifications and publishing withdrawal.
- [ ] ID test matrix: 20 open/close cycles plus cold load, refresh, delayed/expired/replaced/missing image, account switch, exports, print and QR states.
- [ ] Inspect final screenshots, exported image dimensions, browser console/network and final diff.

## 12. Handover

- [x] Report branch/start commit, implementation, bug evidence, tests, visual inspection, security/performance and database changes. No screenshot artifact was saved.
- [x] List environment variable names only, missing approved assets/services, setup, backup/restore and rollback.
- [x] Add Vercel API entry point, serverless Mongo connection reuse, upload payload guard, and Netlify/Vercel cutover and rollback documentation; do not deploy without platform access and verified environment settings.

## Baseline Findings

- Baseline `npm run lint` and `npm run build`: passed (Vite 5.4.21, 1,639 modules). Current lint includes syntax parsing for 62 server source files; the client audit is still a source-pattern check, not ESLint.
- No automated test suite was present at baseline; the isolated Node HTTP suite now has seven integration scenarios.
- Verified defects: uploads are mounted publicly; public event detail does not constrain visibility; announcements include member-visible items for visitors; public gallery does not constrain `published`; ID QR uses enumerable choir IDs; verification returns profile photo/voice part and role; ID artwork is landscape and photo export silently falls back to its URL.
- External prerequisites (approved photography/recordings, production credentials and deployment access) are not present in the repository and will not be fabricated or activated.

## Photo Diagnosis Evidence

- Registration stored a generated local path under `/uploads/profiles/...` or a Cloudinary URL in `Member.profilePicture`.
- `server/src/app.js` exposed the entire upload directory with `express.static`, while the ID card returned and fetched the stored URL directly. The export helper swallowed fetch failures and fell back to the URL, so cross-origin/credential or expired delivery failures could leave a blank photo or taint raster export.
- New profile images now use byte-signature checks and an authenticated photo API; card requests fetch that API with the configured auth header and no-store caching. Existing Cloudinary public assets still need an owner-approved access-mode migration to guarantee legacy privacy.

## Work Log

- `feature/production-upgrade` was created from clean `main` at `5e04df8485c32c2af1056bc883a283f3e3d21c04`; no live service or existing database was changed.
- Baseline and current production builds pass. Tests created and removed only `voice_of_light_test_<pid>_<time>` and a unique local test-upload directory; existing `voice_of_light` was not opened or changed. Current test suite: 7/7.
- Additional work completed after the first checkpoint: private admin/member library, approved public music endpoint/page, public join page and expanded consent-based application intake, private audition playback for leaders, member dashboard profile refresh, Netlify SPA routing, production configuration gates, production payment-simulation shutdown, and a Vercel-compatible Express API entry with cached MongoDB connections and a conservative 4 MB upload/download cap.
- Still incomplete/blocking release: Vercel project creation, environment configuration, deployed verification and Netlify API URL cutover; durable Cloudinary/SMTP verification; real payment gateway/webhook; verified choir photography/recordings/history/leadership/location/schedule/social assets; community, calendar/RSVP, invitations, moderation, setlists/practice mode, request inbox/newsletter, comprehensive CMS, and full desktop/tablet/mobile plus ID-export matrix. Keep Render available until Vercel is verified.
