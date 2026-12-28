import "dotenv/config";

// All settings come from the environment (Backend/.env locally). See .env.example.
const list = (value) => (value || "").split(",").map((v) => v.trim().replace(/\/+$/, "")).filter(Boolean);
const number = (value, fallback) => (Number.isFinite(Number(value)) && value !== "" && value != null ? Number(value) : fallback);

// A missing NODE_ENV counts as production, so forgetting it can only make things stricter
const nodeEnv = process.env.NODE_ENV || "production";
const corsOrigins = list(process.env.CORS_ORIGINS);
const defaultOrigins = ["http://localhost:3000", "http://127.0.0.1:3000"];

const env = {
  nodeEnv,
  port: number(process.env.PORT, 4999),
  mongoUrl: process.env.MONGO_URL || "mongodb://localhost:27017/Micr-Blog-App",
  jwtSecret: process.env.JWT_SECRET || "",
  corsOrigins: corsOrigins.length || nodeEnv === "production" ? corsOrigins : defaultOrigins,
  // Set to the number of proxies in front of the API (e.g. 1 behind nginx) so rate limits see the real IP
  trustProxy: number(process.env.TRUST_PROXY, 0),
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : nodeEnv === "production",
  devSwitcher: process.env.ENABLE_DEV_SWITCHER === "true" && nodeEnv === "development",
  // New accounts must confirm their email address, unless this is switched off
  emailVerification: process.env.EMAIL_VERIFICATION !== "off",
  smtpUrl: process.env.SMTP_URL || "",
  mailFrom: process.env.MAIL_FROM || "",
  // Address of the frontend, used for links in emails
  appUrl: list(process.env.APP_URL)[0] || corsOrigins[0] || defaultOrigins[0],
};

// Refuses to start with settings that would be unsafe or broken
export const checkEnv = (config = env) => {
  // Anyone who can guess the secret can log in as any user
  if (config.jwtSecret.length < 32 || /^change-?me/i.test(config.jwtSecret)) {
    throw new Error("JWT_SECRET must be a random value of at least 32 characters. Generate one with: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"");
  }
  if (config.nodeEnv !== "production") return;
  if (!config.corsOrigins?.length) {
    throw new Error("CORS_ORIGINS must be set to the address of the frontend in production (for local development set NODE_ENV=development)");
  }
  if (config.corsOrigins.includes("*")) {
    throw new Error("CORS_ORIGINS can't be *: list the exact addresses of the frontend");
  }
  if (config.emailVerification && !(config.smtpUrl && config.mailFrom)) {
    throw new Error("SMTP_URL and MAIL_FROM must be set in production so new users can confirm their email. To allow sign-ups without confirmation set EMAIL_VERIFICATION=off");
  }
};

export default env;
