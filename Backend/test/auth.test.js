import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import request from "supertest";
import { useTestDb, makeApp, client, register, login, signUp, PASSWORD } from "./helpers.js";
import { checkEnv } from "../config/env.js";
import User from "../app/models/user-model.js";
import Profile from "../app/models/profile-model.js";
import Post from "../app/models/post-model.js";

useTestDb("auth");
const app = makeApp();
let admin, mod, user;

before(async () => {
  admin = await signUp(app, "admin@test.dev", "Admin Person");
  mod = await signUp(app, "mod@test.dev", "Mod Person");
  user = await signUp(app, "user@test.dev", "User Person");
  await admin.put(`/api/user/role/${mod.id}`).send({ role: "moderator" });
});

describe("registration", () => {
  it("makes only the first account an admin", () => {
    assert.equal(admin.role, "admin");
    assert.equal(user.role, "user");
  });

  it("refuses a duplicate email, also with different case", async () => {
    const res = await register(app, "USER@test.dev");
    assert.equal(res.status, 400);
    assert.equal(res.body.errors[0].msg, "email already exists");
  });

  it("refuses weak and over-long passwords", async () => {
    assert.equal((await register(app, "weak@test.dev", "password")).status, 400);
    assert.equal((await register(app, "long@test.dev", "Aa1!" + "x".repeat(70))).status, 400);
  });

  it("never returns the password hash", async () => {
    const res = await register(app, "fresh@test.dev");
    assert.equal(res.status, 201);
    assert.equal(res.body.password, undefined);
    assert.equal(res.body.tokenVersion, undefined);
  });

  it("refuses unexpected input types", async () => {
    const res = await request(app).post("/api/user/register").send({ email: { $ne: null }, password: PASSWORD });
    assert.equal(res.status, 400);
  });
});

describe("login and session cookie", () => {
  it("sets an httpOnly, SameSite=Strict cookie and returns no token", async () => {
    const res = await request(app).post("/api/user/login").send({ email: "user@test.dev", password: PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.body.token, undefined);
    const cookie = res.headers["set-cookie"].join(";");
    assert.match(cookie, /token=/);
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Strict/i);
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const wrong = await request(app).post("/api/user/login").send({ email: "user@test.dev", password: "Wrong@1234" });
    const unknown = await request(app).post("/api/user/login").send({ email: "nobody@test.dev", password: "Wrong@1234" });
    assert.equal(wrong.status, 401);
    assert.deepEqual(wrong.body, unknown.body);
  });

  it("does not reject a login just because the password is weak", async () => {
    const res = await request(app).post("/api/user/login").send({ email: "user@test.dev", password: "short" });
    assert.equal(res.status, 401);
  });

  it("refuses requests without a session", async () => {
    assert.equal((await request(app).get("/api/user/account")).status, 401);
  });

  it("accepts a Bearer token for API clients", async () => {
    const token = jwt.sign({ userID: user.id, v: 0 }, process.env.JWT_SECRET);
    const res = await request(app).get("/api/user/account").set("Authorization", `Bearer ${token}`);
    assert.equal(res.status, 200);
  });

  it("refuses forged, unsigned and expired tokens", async () => {
    const forged = jwt.sign({ userID: user.id, v: 0 }, "some-other-secret");
    const unsigned = jwt.sign({ userID: user.id, v: 0 }, null, { algorithm: "none" });
    const expired = jwt.sign({ userID: user.id, v: 0, exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET);
    for (const token of [forged, unsigned, expired, "garbage"]) {
      assert.equal((await request(app).get("/api/user/account").set("Authorization", token)).status, 401);
    }
  });

  it("ignores a role inside the token: the role comes from the database", async () => {
    const token = jwt.sign({ userID: user.id, v: 0, role: "admin" }, process.env.JWT_SECRET);
    assert.equal((await request(app).get("/api/user/list").set("Authorization", token)).status, 403);
  });

  it("logs out by clearing the cookie", async () => {
    const c = await login(app, "user@test.dev");
    assert.equal((await c.post("/api/user/logout")).status, 200);
    assert.equal((await c.get("/api/user/account")).status, 401);
  });
});

describe("CSRF protection", () => {
  it("blocks changing requests that carry the cookie but not the X-Requested-With header", async () => {
    const res = await user.agent.put(`/api/profile/edit/${user.id}`).send({ userName: "Hacked Name" });
    assert.equal(res.status, 403);
    assert.equal((await Profile.findOne({ user: user.id })).userName, "User Person");
  });

  it("allows them with the header", async () => {
    const res = await user.put(`/api/profile/edit/${user.id}`).send({ userName: "User Person" });
    assert.equal(res.status, 200);
  });

  it("only lets the configured origin read responses with credentials", async () => {
    const good = await request(app).get("/api/user/account").set("Origin", "http://localhost:3000");
    const evil = await request(app).get("/api/user/account").set("Origin", "https://evil.example");
    assert.equal(good.headers["access-control-allow-origin"], "http://localhost:3000");
    assert.equal(evil.headers["access-control-allow-origin"], undefined);
  });
});

describe("rate limiting", () => {
  it("blocks an account after too many failed logins, but not successful ones", async () => {
    const limited = makeApp({ login: 3, auth: 100, register: 100, api: 1000 });
    for (let i = 0; i < 5; i++) {
      assert.equal((await request(limited).post("/api/user/login").send({ email: "admin@test.dev", password: PASSWORD })).status, 200);
    }
    const codes = [];
    for (let i = 0; i < 4; i++) {
      codes.push((await request(limited).post("/api/user/login").send({ email: "admin@test.dev", password: "Wrong@1234" })).status);
    }
    assert.deepEqual(codes, [401, 401, 401, 429]);
    const blocked = await request(limited).post("/api/user/login").send({ email: "admin@test.dev", password: PASSWORD });
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.error, /Too many/);
  });
});

describe("password change", () => {
  it("needs the current password and ends every existing session", async () => {
    await register(app, "changer@test.dev");
    const first = await login(app, "changer@test.dev");
    const second = await login(app, "changer@test.dev");

    const wrong = await first.put("/api/user/reset").send({ password: "Wrong@1234", newPassword: "Newer@1234" });
    assert.equal(wrong.status, 400);

    const ok = await first.put("/api/user/reset").send({ password: PASSWORD, newPassword: "Newer@1234" });
    assert.equal(ok.status, 200);
    assert.equal((await first.get("/api/user/account")).status, 401);
    assert.equal((await second.get("/api/user/account")).status, 401);
    await login(app, "changer@test.dev", "Newer@1234");
  });
});

describe("user management", () => {
  it("is closed to normal users", async () => {
    assert.equal((await user.get("/api/user/list")).status, 403);
    assert.equal((await user.put(`/api/user/role/${mod.id}`).send({ role: "user" })).status, 403);
    assert.equal((await user.delete(`/api/user/deleteUser/${mod.id}`)).status, 403);
  });

  it("shows admins full emails and moderators masked ones", async () => {
    const full = (await admin.get("/api/user/list")).body.map((u) => u.email);
    const masked = (await mod.get("/api/user/list")).body.map((u) => u.email);
    assert.ok(full.includes("user@test.dev"));
    assert.ok(masked.includes("u***@test.dev"));
    assert.ok(!masked.includes("user@test.dev"));
  });

  it("lets moderators view but not change roles", async () => {
    assert.equal((await mod.put(`/api/user/role/${user.id}`).send({ role: "admin" })).status, 403);
  });

  it("only changes the role, and only to a known role", async () => {
    const target = await signUp(app, "target@test.dev");
    const bad = await admin.put(`/api/user/role/${target.id}`).send({ role: "superadmin" });
    assert.equal(bad.status, 400);

    const res = await admin.put(`/api/user/role/${target.id}`).send({ role: "moderator", email: "taken@evil.dev", password: "plain" });
    assert.equal(res.status, 200);
    const saved = await User.findById(target.id);
    assert.equal(saved.role, "moderator");
    assert.equal(saved.email, "target@test.dev");
    await login(app, "target@test.dev"); // password untouched
  });

  it("applies a role change to sessions that are already open", async () => {
    const target = await signUp(app, "demoted@test.dev");
    await admin.put(`/api/user/role/${target.id}`).send({ role: "admin" });
    assert.equal((await target.get("/api/user/list")).status, 200);
    await admin.put(`/api/user/role/${target.id}`).send({ role: "user" });
    assert.equal((await target.get("/api/user/list")).status, 403);
  });

  it("answers 400 for invalid ids and 404 for unknown users", async () => {
    assert.equal((await admin.put("/api/user/role/not-an-id").send({ role: "user" })).status, 400);
    assert.equal((await admin.put("/api/user/role/0123456789abcdef01234567").send({ role: "user" })).status, 404);
    assert.equal((await admin.put(`/api/user/role/${admin.id}`).send({ role: "user" })).status, 400);
  });

  it("removes a user with everything they left behind, and ends their session", async () => {
    const gone = await signUp(app, "gone@test.dev", "Gone Person");
    await gone.put(`/api/profile/follow/${user.id}`);
    await user.put(`/api/profile/follow/${gone.id}`);
    const own = (await gone.post("/api/post/create").send({ title: "Mine", body: "To be removed" })).body;
    const other = (await user.post("/api/post/create").send({ title: "Other", body: "Stays" })).body;
    await gone.put(`/api/post/comments/${other._id}`).send({ body: "a comment" });
    await gone.put(`/api/post/like/${other._id}`);

    assert.equal((await admin.delete(`/api/user/deleteUser/${gone.id}`)).status, 200);
    assert.equal((await gone.get("/api/user/account")).status, 401);
    assert.equal(await Profile.countDocuments({ user: gone.id }), 0);
    assert.equal(await Post.countDocuments({ _id: own._id }), 0);
    const kept = await Post.findById(other._id);
    assert.equal(kept.comments.length, 0);
    assert.equal(kept.likes.length, 0);
    const mine = await Profile.findOne({ user: user.id });
    assert.ok(!mine.followers.includes(gone.id) && !mine.following.includes(gone.id));
  });

  it("refuses to remove your own account", async () => {
    assert.equal((await admin.delete(`/api/user/deleteUser/${admin.id}`)).status, 400);
  });
});

describe("errors and headers", () => {
  it("answers bad JSON with a short JSON message, no stack trace", async () => {
    const res = await request(app).post("/api/user/login").set("Content-Type", "application/json").send("{bad");
    assert.equal(res.status, 400);
    assert.match(res.headers["content-type"], /json/);
    assert.doesNotMatch(JSON.stringify(res.body), /at |node_modules|\\|\//);
  });

  it("answers unknown routes with JSON 404", async () => {
    const res = await request(app).get("/api/nothing-here");
    assert.equal(res.status, 404);
    assert.deepEqual(res.body, { error: "Not found" });
  });

  it("sends security headers and hides the framework", async () => {
    const res = await request(app).get("/api/user/account");
    assert.equal(res.headers["x-powered-by"], undefined);
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.ok(res.headers["content-security-policy"]);
  });
});

describe("configuration", () => {
  it("refuses to start with a weak or placeholder secret", () => {
    assert.throws(() => checkEnv({ jwtSecret: "short" }));
    assert.throws(() => checkEnv({ jwtSecret: "change-me" + "x".repeat(40) }));
    assert.doesNotThrow(() => checkEnv({ jwtSecret: "x".repeat(48) }));
  });
});

describe("dev switcher guard", async () => {
  const { default: devOnly } = await import("../app/middlewares/devOnly.js");
  const run = (req) => {
    let status = 200;
    const res = { status: (s) => { status = s; return { json: () => {} }; } };
    devOnly({ headers: {}, socket: { remoteAddress: "127.0.0.1" }, hostname: "localhost", ...req }, res, () => {});
    return status;
  };

  it("allows plain local requests", () => assert.equal(run({}), 200));
  it("refuses requests that came through a proxy", () => assert.equal(run({ headers: { "x-forwarded-for": "203.0.113.9" } }), 403));
  it("refuses other machines and other websites", () => {
    assert.equal(run({ socket: { remoteAddress: "192.168.1.20" } }), 403);
    assert.equal(run({ hostname: "evil.example" }), 403);
    assert.equal(run({ headers: { origin: "https://evil.example" } }), 403);
  });
  it("is off unless NODE_ENV is development", async () => {
    const { devSwitcherEnabled } = await import("../app/middlewares/devOnly.js");
    assert.equal(devSwitcherEnabled(), false);
  });
});
