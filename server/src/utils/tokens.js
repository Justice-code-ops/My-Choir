import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const signToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      status: user.status,
      ver: user.tokenVersion || 0
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

export const cookieOptions = () => ({
  httpOnly: true,
  secure: env.nodeEnv === "production",
  sameSite: env.nodeEnv === "production" ? "none" : "lax",
  maxAge: env.jwtCookieExpiresDays * 24 * 60 * 60 * 1000
});

export const generatePasswordResetToken = () => crypto.randomBytes(32).toString("hex");

export const hashPasswordResetToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

export const verifyPasswordReset = (token) => {
  return !!token && token.length === 64;
};
