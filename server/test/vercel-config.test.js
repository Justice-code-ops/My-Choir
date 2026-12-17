import assert from "node:assert/strict";
import { test } from "node:test";

test("Vercel accepts a 4 MB file limit and rejects larger proxied files", async () => {
  const required = {
    NODE_ENV: "production",
    HOSTING_PROVIDER: "vercel",
    MONGO_URI: "mongodb+srv://test:test@example.mongodb.net/voice-of-light",
    JWT_SECRET: "vercel-config-test-secret-with-more-than-thirty-two-characters",
    CLIENT_URL: "https://choir.example",
    PUBLIC_APP_URL: "https://choir.example",
    CORS_ORIGINS: "https://choir.example",
    SMTP_HOST: "smtp.example",
    SMTP_USER: "test@example.test",
    SMTP_PASS: "test-password",
    CLOUDINARY_CLOUD_NAME: "test-cloud",
    CLOUDINARY_API_KEY: "test-key",
    CLOUDINARY_API_SECRET: "test-secret"
  };
  const names = [...Object.keys(required), "MAX_FILE_SIZE_MB"];
  const previous = new Map(names.map((name) => [name, process.env[name]]));

  try {
    Object.assign(process.env, required);
    process.env.MAX_FILE_SIZE_MB = "4";
    const defaultConfig = await import(`../src/config/env.js?vercel-default=${Date.now()}`);
    assert.equal(defaultConfig.env.maxFileSizeMb, 4);
    defaultConfig.validateEnv();

    process.env.MAX_FILE_SIZE_MB = "5";
    const oversizedConfig = await import(`../src/config/env.js?vercel-oversized=${Date.now()}`);
    assert.throws(oversizedConfig.validateEnv, /must not exceed 4 on Vercel/);
  } finally {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
