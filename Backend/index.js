import env, { checkEnv } from "./config/env.js";
import configDb from "./config/db.js";
import { createApp } from "./app.js";

try {
  checkEnv();
  await configDb(env.mongoUrl);
} catch (err) {
  console.error("Server not started:", err.message);
  process.exit(1);
}

createApp().listen(env.port, () => {
  console.log("Server is running at port No:", env.port);
  if (env.devSwitcher) console.log("Dev user switcher is ON (passwordless login from this computer)");
});
