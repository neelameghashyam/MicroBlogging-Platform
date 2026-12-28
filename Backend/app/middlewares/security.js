import mongoose from "mongoose";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { AUTH_COOKIE } from "./authentication.js";

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

// Cookie sessions need CSRF protection. Besides the SameSite=Strict cookie, every changing
// request that carries the cookie must send X-Requested-With: XMLHttpRequest. Other websites
// can't add that header without a CORS preflight, which the origin allow-list refuses.
export const requireAjaxHeader = (req, res, next) => {
  if (SAFE_METHODS.includes(req.method) || !req.cookies?.[AUTH_COOKIE]) return next();
  if (req.get("X-Requested-With") === "XMLHttpRequest") return next();
  return res.status(403).json({ error: "Request blocked. Please reload the page and try again." });
};

// Answers 400 instead of a database error when an id in the URL or body isn't valid
export const validId = (...names) => (req, res, next) => {
  for (const name of names) {
    const value = req.params[name] ?? req.body?.[name];
    if (!mongoose.isValidObjectId(value) || typeof value !== "string") {
      return res.status(400).json({ error: `Invalid ${name === "id" ? "id" : name}` });
    }
  }
  next();
};

const limiter = ({ error, ...options }) =>
  rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error },
    ...options,
  });

// limits: numbers per window, so tests can lower them
export const createRateLimits = ({ login = 10, auth = 100, register = 10, registerEmail = 3, forgot = 10, forgotEmail = 3, api = 1000 } = {}) => ({
  // Failed logins per account and address. Successful logins don't count.
  loginFailures: limiter({
    windowMs: 15 * 60 * 1000,
    limit: login,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${req.userID || String(req.body?.email || "").toLowerCase()}`,
    error: "Too many failed attempts. Please wait 15 minutes and try again.",
  }),
  // All login attempts from one address, whatever the email
  authPerIp: limiter({ windowMs: 15 * 60 * 1000, limit: auth, error: "Too many attempts. Please wait a few minutes and try again." }),
  register: limiter({ windowMs: 60 * 60 * 1000, limit: register, error: "Too many sign-ups. Please try again later." }),
  // Emails sent to one address, so sign-up can't be used to flood somebody's inbox.
  // Runs after validation, when the address is already in its normalised form.
  registerEmail: limiter({
    windowMs: 60 * 60 * 1000,
    limit: registerEmail,
    keyGenerator: (req) => String(req.body?.email || ""),
    error: "We already sent several emails to this address. Please check your inbox, or try again in an hour.",
  }),
  forgot: limiter({ windowMs: 60 * 60 * 1000, limit: forgot, error: "Too many requests for a reset link. Please try again later." }),
  // Counts unknown addresses too, so the limit doesn't tell whether there is an account
  forgotEmail: limiter({
    windowMs: 60 * 60 * 1000,
    limit: forgotEmail,
    keyGenerator: (req) => String(req.body?.email || ""),
    error: "A reset link was already requested several times for this address. Please check your inbox, or try again in an hour.",
  }),
  api: limiter({ windowMs: 15 * 60 * 1000, limit: api, error: "Too many requests. Please slow down." }),
});

// JSON errors for bad request bodies, unknown routes and anything unexpected
export const notFound = (req, res) => res.status(404).json({ error: "Not found" });

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "The request body is not valid JSON." });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "The request is too large." });
  if (err.name === "CastError") return res.status(400).json({ error: "Invalid id" });
  console.error(err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
};
