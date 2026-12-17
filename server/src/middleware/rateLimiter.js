import rateLimit from "express-rate-limit";

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again later."
  },
  standardHeaders: true,
  legacyHeaders: false
});

export const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: {
    success: false,
    message: "Too many messages submitted. Please try again later."
  },
  standardHeaders: true,
  legacyHeaders: false
});

export const verificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  message: {
    success: false,
    message: "Too many ID verification attempts. Please try again later."
  },
  standardHeaders: true,
  legacyHeaders: false
});

