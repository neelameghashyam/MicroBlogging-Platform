import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/user-model.js";
import env from "../../config/env.js";

export const AUTH_COOKIE = "token";
const TOKEN_DAYS = 3;

export const signToken = (user) =>
  jwt.sign({ userID: String(user._id), v: user.tokenVersion || 0 }, env.jwtSecret, {
    algorithm: "HS256",
    expiresIn: `${TOKEN_DAYS}d`,
  });

const cookieOptions = () => ({
  httpOnly: true, // page scripts can't read it, so an XSS bug can't steal the session
  sameSite: "strict",
  secure: env.cookieSecure,
  path: "/",
});

export const setAuthCookie = (res, user) =>
  res.cookie(AUTH_COOKIE, signToken(user), { ...cookieOptions(), maxAge: TOKEN_DAYS * 24 * 60 * 60 * 1000 });

export const clearAuthCookie = (res) => res.clearCookie(AUTH_COOKIE, cookieOptions());

const unauthorized = (res, error = "Please log in.") => res.status(401).json({ error });

// Accepts the session cookie, or an Authorization header for API clients.
// The user and role are read from the database on every request, so removing a user,
// changing their role or changing their password takes effect immediately.
const authenticateUser = async (req, res, next) => {
  const fromCookie = req.cookies?.[AUTH_COOKIE];
  const token = fromCookie || req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return unauthorized(res);

  let data;
  try {
    data = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    return unauthorized(res, "Your session has expired. Please log in again.");
  }
  if (!mongoose.isValidObjectId(data.userID)) return unauthorized(res);

  try {
    const user = await User.findById(data.userID).select("role tokenVersion").lean();
    if (!user || (user.tokenVersion || 0) !== (data.v || 0)) {
      return unauthorized(res, "Your session has expired. Please log in again.");
    }
    req.userID = String(user._id);
    req.role = user.role;
    next();
  } catch (err) {
    next(err);
  }
};

export default authenticateUser;
