import env from "../../config/env.js";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
const LOOPBACK = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];

// Off unless NODE_ENV=development AND ENABLE_DEV_SWITCHER=true, so a missing NODE_ENV
// on a server can never turn on passwordless login.
export const devSwitcherEnabled = () => env.devSwitcher;

const isLocalOrigin = (origin) => {
  try {
    return LOCAL_HOSTS.includes(new URL(origin).hostname);
  } catch {
    return false;
  }
};

// These routes log in without a password, so other machines and other websites
// (via Origin, or Host in case of DNS rebinding) must not be able to use them.
// Requests that came through a proxy are refused too, because the proxy itself is local.
const devOnly = (req, res, next) => {
  const { origin } = req.headers;
  const proxied = ["x-forwarded-for", "x-forwarded-host", "x-real-ip", "forwarded"].some((h) => req.headers[h]);
  const allowed =
    !proxied &&
    LOOPBACK.includes(req.socket.remoteAddress) &&
    LOCAL_HOSTS.includes(req.hostname) &&
    (!origin || isLocalOrigin(origin));
  if (!allowed) {
    return res.status(403).json({ error: "Only available from this computer" });
  }
  next();
};

export default devOnly;
