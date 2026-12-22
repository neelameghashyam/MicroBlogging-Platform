// Shared setup for the API tests. Each test file uses its own throwaway database.
import { after, before } from "node:test";
import mongoose from "mongoose";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.ENABLE_DEV_SWITCHER = "false";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-checkEnv-0123456789";
process.env.CORS_ORIGINS = "http://localhost:3000";

const { createApp } = await import("../app.js");
const { default: configDb } = await import("../config/db.js");

export const PASSWORD = "Test@1234";

// Never let the tests touch a real database: the name must end in "-test"
export const useTestDb = (name) => {
  const base = (process.env.TEST_MONGO_URL || "mongodb://localhost:27017").replace(/\/+$/, "");
  const url = `${base}/microblog-${name}-test`;
  before(async () => {
    await configDb(url);
    if (!mongoose.connection.name.endsWith("-test")) throw new Error("Refusing to run tests on " + mongoose.connection.name);
    await mongoose.connection.dropDatabase();
    await configDb(url); // indexes again after the drop
  });
  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
};

export const makeApp = (rateLimits = { login: 1000, auth: 1000, register: 1000, api: 100000 }) => createApp({ rateLimits });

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

export const login = async (app, email, password = PASSWORD) => {
  const c = client(app);
  const res = await c.post("/api/user/login").send({ email, password });
  if (res.status !== 200) throw new Error(`login ${email} failed: ${res.status} ${JSON.stringify(res.body)}`);
  const me = await c.get("/api/user/account");
  c.id = me.body._id;
  c.role = me.body.role;
  return c;
};

// Registers and logs in; with a name also creates the profile
export const signUp = async (app, email, name) => {
  const res = await register(app, email);
  if (res.status !== 201) throw new Error(`register ${email} failed: ${res.status} ${JSON.stringify(res.body)}`);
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
