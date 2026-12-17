import assert from "node:assert/strict";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";

const dbName = `voice_of_light_test_${process.pid}_${Date.now()}`;
const uploadDir = `.test-uploads/${dbName}`;
const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const uploadRoot = path.resolve(serverRoot, uploadDir);
const databaseUrl = `mongodb://127.0.0.1:27017/${dbName}`;
const secret = "test-only-voice-of-light-jwt-secret-which-is-long-enough";
const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p0sAAAAASUVORK5CYII=",
  "base64"
);

process.env.NODE_ENV = "test";
process.env.MONGO_URI = databaseUrl;
process.env.JWT_SECRET = secret;
process.env.JWT_EXPIRES_IN = "15m";
process.env.PUBLIC_APP_URL = "http://127.0.0.1:5173";
process.env.CLIENT_URL = "http://127.0.0.1:5173";
process.env.UPLOAD_DIR = uploadDir;
process.env.CORS_ORIGINS = "http://127.0.0.1:5173";

let mongoose;
let app;
let server;
let baseUrl;
let User;
let Member;
let Event;
let ContentItem;
let users;
let members;
let tokens;

const makeToken = (user) => jwt.sign({ sub: user._id.toString(), ver: 0 }, secret, { expiresIn: "15m" });

const request = async (pathname, { token, method = "GET", body } = {}) => {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const response = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body && !isFormData ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: isFormData ? body : JSON.stringify(body) } : {})
  });
  const data = response.headers.get("content-type")?.includes("application/json")
    ? await response.json()
    : await response.arrayBuffer();
  return { status: response.status, headers: response.headers, data };
};

before(async () => {
  const mongooseModule = await import("mongoose");
  mongoose = mongooseModule.default;
  assert.match(dbName, /^voice_of_light_test_/);
  await mongoose.connect(databaseUrl, { serverSelectionTimeoutMS: 5000 });
  assert.equal(mongoose.connection.name, dbName, "tests must connect only to their unique synthetic database");

  const [serverModule, userModule, memberModule, eventModule, contentModule] = await Promise.all([
    import("../src/app.js"),
    import("../src/models/User.js"),
    import("../src/models/Member.js"),
    import("../src/models/Event.js"),
    import("../src/models/ContentItem.js")
  ]);
  app = serverModule.app;
  User = userModule.User;
  Member = memberModule.Member;
  Event = eventModule.Event;
  ContentItem = contentModule.ContentItem;

  await fs.mkdir(path.join(uploadRoot, "profiles"), { recursive: true });
  await fs.writeFile(path.join(uploadRoot, "profiles", "synthetic.png"), onePixelPng);
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const memberUser = await User.create({
    email: "member-a@example.test",
    passwordHash: "not-used-in-these-tests",
    role: "member",
    status: "approved"
  });
  const privateUser = await User.create({
    email: "member-b@example.test",
    passwordHash: "not-used-in-these-tests",
    role: "member",
    status: "approved"
  });
  const adminUser = await User.create({
    email: "admin@example.test",
    passwordHash: "not-used-in-these-tests",
    role: "admin",
    status: "approved"
  });
  const pendingUser = await User.create({
    email: "pending@example.test",
    passwordHash: "not-used-in-these-tests",
    role: "member",
    status: "pending"
  });

  const memberA = await Member.create({
    user: memberUser._id,
    fullName: "Visible Synthetic Member",
    gender: "Prefer not to say",
    phone: "+2348000000001",
    email: memberUser.email,
    address: "Private address must not leak",
    occupation: "Private occupation",
    nextOfKin: { name: "Private contact", phone: "+2348000000002", relationship: "Sibling" },
    emergencyNotes: "Private health note",
    voicePart: "Alto",
    choirPost: "Choir Member",
    status: "approved",
    choirId: "VOL-TEST-001",
    showInDirectory: true,
    showProfilePhotoInDirectory: true,
    profilePicture: {
      url: "/uploads/profiles/synthetic.png",
      publicId: "profiles/synthetic.png",
      provider: "local",
      mimeType: "image/png"
    }
  });
  const memberB = await Member.create({
    user: privateUser._id,
    fullName: "Hidden Synthetic Member",
    gender: "Prefer not to say",
    phone: "+2348000000003",
    email: privateUser.email,
    address: "Another private address",
    voicePart: "Tenor",
    status: "approved",
    choirId: "VOL-TEST-002",
    showInDirectory: false,
    showProfilePhotoInDirectory: false
  });
  await User.updateOne({ _id: memberUser._id }, { member: memberA._id });
  await User.updateOne({ _id: privateUser._id }, { member: memberB._id });

  users = { memberUser, privateUser, adminUser, pendingUser };
  members = { memberA, memberB };
  tokens = {
    member: makeToken(memberUser),
    private: makeToken(privateUser),
    admin: makeToken(adminUser),
    pending: makeToken(pendingUser)
  };
});

after(async () => {
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  if (mongoose?.connection?.readyState === 1) {
    assert.equal(mongoose.connection.name, dbName, "cleanup may only remove this test's synthetic database");
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  const allowedTestRoot = path.resolve(serverRoot, ".test-uploads");
  assert.ok(uploadRoot.startsWith(`${allowedTestRoot}${path.sep}`));
  await fs.rm(uploadRoot, { recursive: true, force: true });
});

test("Vercel entry exports the Express app and reuses its active database connection", async () => {
  const [{ default: vercelApp }, { connectDB }] = await Promise.all([
    import("../src/index.js"),
    import("../src/config/db.js")
  ]);
  assert.equal(vercelApp, app);
  assert.equal(await connectDB(), mongoose.connection);
});

test("public event, announcement and gallery endpoints hide private and draft content", async () => {
  const publicEvent = await Event.create({
    title: "Public Synthetic Event",
    startsAt: new Date(Date.now() + 86400000),
    visibility: "public",
    status: "published",
    attendanceCode: "SECRET-CHECK-IN-CODE"
  });
  const membersEvent = await Event.create({
    title: "Private Synthetic Event",
    startsAt: new Date(Date.now() + 86400000),
    visibility: "members",
    status: "published"
  });
  const draftEvent = await Event.create({
    title: "Draft Synthetic Event",
    startsAt: new Date(Date.now() + 86400000),
    visibility: "public",
    status: "draft"
  });
  await ContentItem.create({
    type: "announcement",
    title: "Public note",
    body: "Visible",
    published: true,
    visibility: "public",
    approvedForPublic: true,
    consentConfirmed: true
  });
  await ContentItem.create({ type: "announcement", title: "Members note", body: "Private", published: true, visibility: "members" });
  await ContentItem.create({
    type: "gallery-image",
    title: "Approved image",
    published: true,
    visibility: "public",
    approvedForPublic: true,
    consentConfirmed: true
  });
  await ContentItem.create({ type: "gallery-image", title: "Unpublished image", published: false, visibility: "public" });

  const eventList = await request("/public/events?status=draft");
  assert.equal(eventList.status, 200);
  assert.deepEqual(eventList.data.data.map((item) => item._id), [publicEvent._id.toString()]);
  assert.equal(eventList.data.data[0].attendanceCode, undefined);
  assert.equal((await request(`/public/events/${membersEvent._id}`)).status, 404);
  assert.equal((await request(`/public/events/${draftEvent._id}`)).status, 404);

  const announcements = await request("/public/announcements");
  assert.deepEqual(announcements.data.data.map((item) => item.title), ["Public note"]);
  const gallery = await request("/public/gallery");
  assert.deepEqual(gallery.data.data.map((item) => item.title), ["Approved image"]);
});

test("member directory and photo API enforce explicit privacy choices", async () => {
  const directory = await request("/members/search/query?q=Synthetic", { token: tokens.member });
  assert.equal(directory.status, 200);
  assert.equal(directory.data.data.length, 1);
  assert.equal(directory.data.data[0].fullName, "Visible Synthetic Member");
  for (const field of ["email", "phone", "address", "occupation", "nextOfKin", "emergencyNotes"]) {
    assert.equal(directory.data.data[0][field], undefined, `${field} must not be included in directory results`);
  }

  const ownPhoto = await request("/members/profile/photo", { token: tokens.member });
  assert.equal(ownPhoto.status, 200);
  assert.match(ownPhoto.headers.get("content-type"), /image\/png/);
  assert.match(ownPhoto.headers.get("cache-control"), /no-store/);
  assert.equal((await request(`/members/${members.memberB._id}/photo`, { token: tokens.member })).status, 403);
  assert.equal((await request(`/members/${members.memberA._id}/photo`)).status, 401);
  assert.equal((await request("/uploads/profiles/synthetic.png")).status, 404);
  assert.equal((await request("/members/profile", { token: tokens.pending })).status, 403);
});

test("library uploads validate file signatures and downloads enforce publication permissions", async () => {
  const privateForm = new FormData();
  privateForm.append("type", "music-sheet");
  privateForm.append("title", "Private synthetic score");
  privateForm.append("visibility", "members");
  privateForm.append("published", "true");
  privateForm.append("file", new Blob([onePixelPng], { type: "image/png" }), "score.png");
  const privateUpload = await request("/admin/media", { token: tokens.admin, method: "POST", body: privateForm });
  assert.equal(privateUpload.status, 201);
  assert.equal(privateUpload.data.data.file.publicId, undefined);
  assert.equal((await request(privateUpload.data.data.file.url, { token: tokens.member })).status, 200);
  assert.equal((await request(privateUpload.data.data.file.url)).status, 401);
  const memberLibrary = await request("/content?type=music-sheet", { token: tokens.member });
  assert.deepEqual(memberLibrary.data.data.map((item) => item.title), ["Private synthetic score"]);
  const visitorLibrary = await request("/content?type=music-sheet");
  assert.deepEqual(visitorLibrary.data.data, []);

  const publicForm = new FormData();
  publicForm.append("type", "gallery-image");
  publicForm.append("title", "Approved synthetic gallery image");
  publicForm.append("visibility", "public");
  publicForm.append("published", "true");
  publicForm.append("approvedForPublic", "true");
  publicForm.append("consentConfirmed", "true");
  publicForm.append("file", new Blob([onePixelPng], { type: "image/png" }), "public.png");
  const publicUpload = await request("/admin/media", { token: tokens.admin, method: "POST", body: publicForm });
  assert.equal(publicUpload.status, 201);
  assert.equal((await request(publicUpload.data.data.file.url)).status, 200);
  const publicGallery = await request("/content?type=gallery-image");
  assert.ok(publicGallery.data.data.some((item) => item.title === "Approved synthetic gallery image"));
  assert.ok(!publicGallery.data.data.some((item) => item.title === "Unpublished image"));

  const invalidForm = new FormData();
  invalidForm.append("type", "gallery-image");
  invalidForm.append("title", "Spoofed image");
  invalidForm.append("file", new Blob(["not actually an image"], { type: "image/png" }), "spoof.png");
  const invalidUpload = await request("/admin/media", { token: tokens.admin, method: "POST", body: invalidForm });
  assert.equal(invalidUpload.status, 400);
});

test("membership applications require consent, remain pending, and keep audition audio leader-only", async () => {
  const application = new FormData();
  application.append("email", "applicant@example.test");
  application.append("password", "Synthetic-Application-Password-42!");
  application.append("fullName", "Synthetic Applicant");
  application.append("phone", "+2348000000008");
  application.append("gender", "Prefer not to say");
  application.append("voicePart", "Not Sure");
  application.append("address", "Synthetic location");
  application.append("motivation", "I would like to worship and grow through music.");
  application.append("availability", "Evenings and weekends");
  application.append("applicationConsent", "true");
  application.append("profilePicture", new Blob([onePixelPng], { type: "image/png" }), "applicant.png");
  application.append("auditionRecording", new Blob([Buffer.from("ID3\u0004\u0000\u0000\u0000\u0000\u0000\u0000")], { type: "audio/mpeg" }), "audition.mp3");

  const response = await request("/auth/register", { method: "POST", body: application });
  assert.equal(response.status, 201);
  assert.equal(response.data.data.status, "pending");
  const login = await request("/auth/login", { method: "POST", body: { email: "applicant@example.test", password: "Synthetic-Application-Password-42!" } });
  assert.equal(login.status, 403);

  const anonymousAudio = await request(`/approvals/${response.data.data.memberId}/audition`);
  assert.equal(anonymousAudio.status, 401);
  const memberAudio = await request(`/approvals/${response.data.data.memberId}/audition`, { token: tokens.member });
  assert.equal(memberAudio.status, 403);
  const adminAudio = await request(`/approvals/${response.data.data.memberId}/audition`, { token: tokens.admin });
  assert.equal(adminAudio.status, 200);
  assert.match(adminAudio.headers.get("content-type"), /audio\/mpeg/);

  const noConsent = new FormData();
  noConsent.append("email", "no-consent@example.test");
  noConsent.append("password", "Synthetic-Application-Password-42!");
  noConsent.append("fullName", "No Consent");
  noConsent.append("phone", "+2348000000009");
  noConsent.append("gender", "Prefer not to say");
  noConsent.append("voicePart", "Alto");
  noConsent.append("address", "Synthetic location");
  noConsent.append("motivation", "Test application");
  noConsent.append("availability", "Evenings");
  noConsent.append("profilePicture", new Blob([onePixelPng], { type: "image/png" }), "applicant.png");
  assert.equal((await request("/auth/register", { method: "POST", body: noConsent })).status, 422);
});

test("QR verification is opaque, minimal, revocable and reissuable", async () => {
  const cardResponse = await request("/id-card/my-card", { token: tokens.member });
  assert.equal(cardResponse.status, 200);
  const card = cardResponse.data.data;
  const reference = new URL(card.verificationUrl).pathname.split("/").at(-1);
  assert.match(reference, /^[A-Za-z0-9_-]{43}$/);
  assert.match(card.member.photoUrl, /^\/members\//);

  const verification = await request(`/id-card/verify/${reference}`);
  assert.equal(verification.status, 200);
  assert.equal(verification.data.data.isValid, true);
  assert.deepEqual(Object.keys(verification.data.data).sort(), ["choirId", "isValid", "name", "status", "validUntil"].sort());
  assert.equal((await request("/id-card/verify/guessable-choir-id")).status, 404);

  const forbidden = await request(`/id-card/${members.memberA._id}/revoke`, { token: tokens.member, method: "PATCH" });
  assert.equal(forbidden.status, 403);
  const revoked = await request(`/id-card/${members.memberA._id}/revoke`, { token: tokens.admin, method: "PATCH" });
  assert.equal(revoked.status, 200);
  const revokedCheck = await request(`/id-card/verify/${reference}`);
  assert.equal(revokedCheck.data.data.isValid, false);
  assert.equal(revokedCheck.data.data.status, "revoked");

  const reissued = await request(`/id-card/${members.memberA._id}/reissue`, { token: tokens.admin, method: "POST" });
  assert.equal(reissued.status, 200);
  const nextReference = new URL(reissued.data.data.verificationUrl).pathname.split("/").at(-1);
  assert.notEqual(nextReference, reference);
  assert.equal((await request(`/id-card/verify/${reference}`)).status, 404);
  assert.equal((await request(`/id-card/verify/${nextReference}`)).data.data.isValid, true);
});

test("logout revokes previously issued bearer tokens", async () => {
  const logout = await request("/auth/logout", { token: tokens.private, method: "POST" });
  assert.equal(logout.status, 200);
  const staleSession = await request("/auth/me", { token: tokens.private });
  assert.equal(staleSession.status, 401);
});

test("online payment simulation is disabled in production and cannot change a submitted amount", async () => {
  const { env } = await import("../src/config/env.js");
  const previousEnvironment = env.nodeEnv;
  const previousProcessEnvironment = process.env.NODE_ENV;
  env.nodeEnv = "production";
  process.env.NODE_ENV = "production";
  try {
    const blocked = await request("/payments/me/simulate", {
      token: tokens.member,
      method: "POST",
      body: { month: 1, year: 2026, amount: 1 }
    });
    assert.equal(blocked.status, 503);
  } finally {
    env.nodeEnv = previousEnvironment;
    process.env.NODE_ENV = previousProcessEnvironment;
  }

  const alteredAmount = await request("/payments/me/simulate", {
    token: tokens.member,
    method: "POST",
    body: { month: 1, year: 2026, amount: 1 }
  });
  assert.equal(alteredAmount.status, 400);
});
