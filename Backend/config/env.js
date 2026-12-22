import "dotenv/config";

// All settings come from the environment (Backend/.env locally). See .env.example.
const list = (value) => (value || "").split(",").map((v) => v.trim()).filter(Boolean);
const number = (value, fallback) => (Number.isFinite(Number(value)) && value !== "" && value != null ? Number(value) : fallback);

const env = {
  nodeEnv: process.env.NODE_ENV || "production",
  port: number(process.env.PORT, 4999),
  mongoUrl: process.env.MONGO_URL || "mongodb://localhost:27017/Micr-Blog-App",
  jwtSecret: process.env.JWT_SECRET || "",
  corsOrigins: list(process.env.CORS_ORIGINS || "http://localhost:3000"),
  // Set to the number of proxies in front of the API (e.g. 1 behind nginx) so rate limits see the real IP
  trustProxy: number(process.env.TRUST_PROXY, 0),
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : process.env.NODE_ENV === "production",
  devSwitcher: process.env.ENABLE_DEV_SWITCHER === "true" && process.env.NODE_ENV === "development",
};

// Refuse to start with a secret that could be guessed: anyone who knows it can sign admin tokens
export const checkEnv = (config = env) => {
  if (config.jwtSecret.length < 32 || /^change-?me/i.test(config.jwtSecret)) {
    throw new Error("JWT_SECRET must be a random value of at least 32 characters. Generate one with: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"");
  }
};

export default env;
