const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
const LOOPBACK = ["127.0.0.1", "::1", "::ffff:127.0.0.1"];

export const devSwitcherEnabled = () =>
  process.env.ENABLE_DEV_SWITCHER === "true" && process.env.NODE_ENV !== "production";

const isLocalOrigin = (origin) => {
  try {
    return LOCAL_HOSTS.includes(new URL(origin).hostname);
  } catch {
    return false;
  }
};

// These routes log in without a password, so other machines and other websites
// (via Origin, or Host in case of DNS rebinding) must not be able to use them.
const devOnly = (req, res, next) => {
  const { origin } = req.headers;
  const allowed =
    LOOPBACK.includes(req.socket.remoteAddress) &&
    LOCAL_HOSTS.includes(req.hostname) &&
    (!origin || isLocalOrigin(origin));
  if (!allowed) {
    return res.status(403).json({ error: "Only available from this computer" });
  }
  next();
};

export default devOnly;
