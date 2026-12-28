// Shared setup for the API tests. Each test file uses its own throwaway database.
import { after } from "node:test";
import mongoose from "mongoose";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.ENABLE_DEV_SWITCHER = "false";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-checkEnv-0123456789";
process.env.CORS_ORIGINS = "http://localhost:3000";
process.env.EMAIL_VERIFICATION = "on";

const { createApp } = await import("../app.js");
const { default: configDb } = await import("../config/db.js");
const { outbox } = await import("../app/services/mail.js");
export { outbox };

export const PASSWORD = "Test@1234";

// Never let the tests touch a real database: the name must end in "-test"
// Awaited at the top of each test file, so the database is empty and indexed before any hook runs.
export const useTestDb = async (name) => {
  const base = (process.env.TEST_MONGO_URL || "mongodb://127.0.0.1:27017").replace(/\/+$/, "");
  const url = `${base}/microblog-${name}-test`;
  const wipe = await mongoose.createConnection(url, { serverSelectionTimeoutMS: 5000 }).asPromise();
  await wipe.dropDatabase();
  await wipe.close();
  await configDb(url);
  after(async () => {
    if (mongoose.connection.name.endsWith("-test")) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
};

export const makeApp = (rateLimits = { login: 1000, auth: 1000, register: 1000, registerEmail: 1000, forgot: 1000, forgotEmail: 1000, api: 100000 }) => createApp({ rateLimits });

// A logged-in browser: keeps the session cookie and sends the header the CSRF check expects
export const client = (app) => {
  const agent = request.agent(app);
  const withHeader = (method) => (url) => agent[method](url).set("X-Requested-With", "XMLHttpRequest");
  return {
    agent,
    get: (url) => agent.get(url),
    post: withHeader("post"),
    put: withHeader("put"),
    delete: withHeader("delete"),
  };
};

export const register = (app, email, password = PASSWORD) =>
  request(app).post("/api/user/register").send({ email, password });

// The token from the last confirmation email sent to this address
export const emailedToken = (email) =>
  outbox.filter((m) => m.to === email).at(-1)?.text.match(/verify-email#(\S+)/)?.[1];

// Asks for a reset link and returns its token. The email is sent after the answer, so wait for it.
export const resetToken = async (app, email) => {
  const links = () => outbox.filter((m) => m.to === email).map((m) => m.text.match(/new-password#(\S+)/)?.[1]).filter(Boolean);
  const before = links().length;
  const res = await request(app).post("/api/user/forgot").send({ email });
  if (res.status !== 202) throw new Error(`forgot ${email} failed: ${res.status} ${JSON.stringify(res.body)}`);
  for (let i = 0; i < 100 && links().length === before; i++) await new Promise((done) => setTimeout(done, 20));
  if (links().length === before) throw new Error(`no reset link was sent to ${email}`);
  return links().at(-1);
};

export const verify = (app, token, password = PASSWORD) =>
  request(app).post("/api/user/verify").send({ token, password });

// Signs up and opens the emailed link
export const createUser = async (app, email) => {
  const res = await register(app, email);
  if (res.status !== 202) throw new Error(`register ${email} failed: ${res.status} ${JSON.stringify(res.body)}`);
  const done = await verify(app, emailedToken(email));
  if (done.status !== 201) throw new Error(`verify ${email} failed: ${done.status} ${JSON.stringify(done.body)}`);
  return done;
};

export const login = async (app, email, password = PASSWORD) => {
  const c = client(app);
  const res = await c.post("/api/user/login").send({ email, password });
  if (res.status !== 200) throw new Error(`login ${email} failed: ${res.status} ${JSON.stringify(res.body)}`);
  const me = await c.get("/api/user/account");
  c.id = me.body._id;
  c.role = me.body.role;
  return c;
};

// Creates an account and logs in; with a name also creates the profile
export const signUp = async (app, email, name) => {
  await createUser(app, email);
  const c = await login(app, email);
  if (name) {
    const p = await c.post("/api/profile/create").field("userName", name);
    if (p.status !== 201) throw new Error(`profile ${email} failed: ${p.status} ${JSON.stringify(p.body)}`);
  }
  return c;
};

// Smallest valid PNG
export const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4a30000000049454e44ae426082",
  "hex"
);
