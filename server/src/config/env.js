import dotenv from "dotenv";

dotenv.config();

const toNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const csv = (value, fallback = []) =>
  value
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : fallback;

const isVercel = process.env.HOSTING_PROVIDER === "vercel" || process.env.VERCEL === "1";

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: toNumber(process.env.PORT, 5000),
  mongoUri: process.env.MONGO_URI || "mongodb://127.0.0.1:27017/voice_of_light",
  jwtSecret: process.env.JWT_SECRET || "dev-only-change-me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  jwtCookieExpiresDays: toNumber(process.env.JWT_COOKIE_EXPIRES_DAYS, 7),
  bcryptRounds: toNumber(process.env.BCRYPT_ROUNDS, 12),
  monthlyDue: toNumber(process.env.MONTHLY_DUE, 500),
  clientUrl: process.env.CLIENT_URL || "http://127.0.0.1:5173",
  publicAppUrl: process.env.PUBLIC_APP_URL || process.env.CLIENT_URL || "http://127.0.0.1:5173",
  corsOrigins: csv(process.env.CORS_ORIGINS, [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
  ]),
  maxFileSizeMb: toNumber(process.env.MAX_FILE_SIZE_MB, isVercel ? 4 : 5),
  uploadDir: process.env.UPLOAD_DIR || "uploads",
  organizationName: process.env.ORGANIZATION_NAME || "Voice of Light Chorale",
  churchName: process.env.CHURCH_NAME || "Voice of Light Church",
  organizationEmail: process.env.ORGANIZATION_EMAIL || "voxluminachorale@gmail.com",
  organizationPhone: process.env.ORGANIZATION_PHONE || "",
  organizationLocation: process.env.ORGANIZATION_LOCATION || "",
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: toNumber(process.env.SMTP_PORT, 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || process.env.ORGANIZATION_EMAIL || "voxluminachorale@gmail.com"
  },
  payments: {
    provider: process.env.PAYMENT_PROVIDER,
    publicKey: process.env.PAYMENT_PUBLIC_KEY,
    secretKey: process.env.PAYMENT_SECRET_KEY
  }
};

export const validateEnv = () => {
  if (isVercel && env.maxFileSizeMb > 4) {
    throw new Error("MAX_FILE_SIZE_MB must not exceed 4 on Vercel because function request and response payloads are limited to 4.5 MB");
  }

  if (env.nodeEnv === "production") {
    const missing = [];
    if (!process.env.MONGO_URI) missing.push("MONGO_URI");
    if (!process.env.JWT_SECRET) missing.push("JWT_SECRET");
    if (!process.env.CLIENT_URL) missing.push("CLIENT_URL");
    if (!process.env.PUBLIC_APP_URL) missing.push("PUBLIC_APP_URL");
    if (!process.env.CORS_ORIGINS) missing.push("CORS_ORIGINS");
    if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) missing.push("SMTP_HOST, SMTP_USER, SMTP_PASS");
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      missing.push("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET (durable private uploads)");
    }
    if (missing.length) {
      throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
    }

    const errors = [];
    if (env.jwtSecret.trim().length < 32 || env.jwtSecret === "dev-only-change-me") {
      errors.push("JWT_SECRET must be a unique random value of at least 32 characters");
    }
    if (!env.mongoUri.startsWith("mongodb+srv://") && /mongodb:\/\/(localhost|127\.0\.0\.1)(:|\/)/i.test(env.mongoUri)) {
      errors.push("MONGO_URI must not point to localhost in production");
    }
    for (const [name, value] of [["CLIENT_URL", env.clientUrl], ["PUBLIC_APP_URL", env.publicAppUrl]]) {
      try {
        if (new URL(value).protocol !== "https:") errors.push(`${name} must use HTTPS`);
      } catch {
        errors.push(`${name} must be a valid URL`);
      }
    }
    if (env.corsOrigins.some((origin) => {
      try {
        return new URL(origin).protocol !== "https:";
      } catch {
        return true;
      }
    })) {
      errors.push("Every CORS_ORIGINS entry must be a valid HTTPS origin");
    }
    if (env.maxFileSizeMb < 1 || env.maxFileSizeMb > 20) {
      errors.push("MAX_FILE_SIZE_MB must be between 1 and 20");
    }
    if (errors.length) throw new Error(`Invalid production configuration: ${errors.join("; ")}`);
  }
};
