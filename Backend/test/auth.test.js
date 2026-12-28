import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import request from "supertest";
import { useTestDb, makeApp, createUser, emailedToken, outbox, register, resetToken, login, signUp, verify, PASSWORD } from "./helpers.js";
import env, { checkEnv } from "../config/env.js";
import User from "../app/models/user-model.js";
import Profile from "../app/models/profile-model.js";
import Post from "../app/models/post-model.js";
import PendingUser from "../app/models/pending-user-model.js";
import PasswordReset from "../app/models/password-reset-model.js";

await useTestDb("auth");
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

  it("answers the same for a new and a registered email, and tells only the inbox", async () => {
    const fresh = await register(app, "brand-new@test.dev");
    const taken = await register(app, "USER@test.dev");
    assert.equal(fresh.status, 202);
    assert.equal(taken.status, 202);
    assert.deepEqual(fresh.body, taken.body);
    assert.match(outbox.filter((m) => m.to === "user@test.dev").at(-1).subject, /already have/);
    assert.equal(await PendingUser.countDocuments({ email: "user@test.dev" }), 0);
  });

  it("creates the account only after the emailed link is opened with the right password", async () => {
    await register(app, "careful@test.dev");
    const token = emailedToken("careful@test.dev");
    assert.equal(await User.countDocuments({ email: "careful@test.dev" }), 0);
    assert.equal((await request(app).post("/api/user/login").send({ email: "careful@test.dev", password: PASSWORD })).status, 401);
    assert.equal((await verify(app, "x".repeat(43))).status, 400);
    assert.equal((await verify(app, token, "Wrong@1234")).status, 401);
    assert.equal((await verify(app, { $ne: null })).status, 400);

    const done = await verify(app, token);
    assert.equal(done.status, 201);
    assert.match(done.headers["set-cookie"].join(";"), /token=.*HttpOnly/i);
    assert.equal((await verify(app, token)).status, 400); // works once
  });

  it("doesn't let a stranger's sign-up take over or block somebody's address", async () => {
    await register(app, "victim@test.dev", "Stranger@1234");
    const strangers = emailedToken("victim@test.dev");
    await register(app, "victim@test.dev");
    const own = emailedToken("victim@test.dev");
    assert.equal((await verify(app, strangers)).status, 401); // the owner's password doesn't match
    assert.equal((await verify(app, own)).status, 201);
    assert.equal((await verify(app, strangers, "Stranger@1234")).status, 400); // no longer usable
  });

  it("refuses expired links and never stores the token itself", async () => {
    await register(app, "late@test.dev");
    const token = emailedToken("late@test.dev");
    const pending = await PendingUser.findOne({ email: "late@test.dev" });
    assert.notEqual(pending.tokenHash, token);
    pending.expiresAt = new Date(Date.now() - 1000);
    await pending.save();
    assert.equal((await verify(app, token)).status, 400);
  });

  it("limits how many emails one address can be sent", async () => {
    const limited = makeApp({ register: 100, registerEmail: 2 });
    const codes = [];
    for (let i = 0; i < 3; i++) codes.push((await register(limited, "flooded@test.dev")).status);
    assert.deepEqual(codes, [202, 202, 429]);
    assert.equal((await register(limited, "someone-else@test.dev")).status, 202);
  });

  it("creates accounts straight away when confirmation is switched off", async () => {
    env.emailVerification = false;
    try {
      assert.equal((await register(app, "direct@test.dev")).status, 201);
      const again = await register(app, "direct@test.dev");
      assert.equal(again.status, 400);
      assert.equal(again.body.errors[0].msg, "email already exists");
    } finally {
      env.emailVerification = true;
    }
  });

  it("refuses weak and over-long passwords", async () => {
    assert.equal((await register(app, "weak@test.dev", "password")).status, 400);
    assert.equal((await register(app, "long@test.dev", "Aa1!" + "x".repeat(70))).status, 400);
  });

  it("never returns the password hash", async () => {
    const res = await createUser(app, "fresh@test.dev");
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

  it("tells the page who is logged in without an error for visitors", async () => {
    const visitor = await request(app).get("/api/user/session");
    assert.equal(visitor.status, 200);
    assert.deepEqual(visitor.body, { user: null, message: null });

    const mine = await user.get("/api/user/session");
    assert.equal(mine.body.user.email, "user@test.dev");
    assert.equal(mine.body.user.password, undefined);

    const stale = await request(app).get("/api/user/session").set("Cookie", "token=garbage");
    assert.equal(stale.status, 200);
    assert.equal(stale.body.user, null);
    assert.match(stale.body.message, /expired/);
    assert.match(stale.headers["set-cookie"].join(";"), /token=;/);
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
    await createUser(app, "changer@test.dev");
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

describe("forgotten password", () => {
  const forgot = (target, email) => request(target).post("/api/user/forgot").send({ email });
  const choose = (token, newPassword = "Newer@1234") => request(app).post("/api/user/new-password").send({ token, newPassword });

  it("sets a new password from the emailed link, logs in and ends every older session", async () => {
    const old = await signUp(app, "forgetful@test.dev");
    const token = await resetToken(app, "forgetful@test.dev");
    const done = await choose(token);
    assert.equal(done.status, 200);
    assert.equal(done.body.email, "forgetful@test.dev");
    assert.equal(done.body.password, undefined);
    const cookie = done.headers["set-cookie"].join(";");
    assert.match(cookie, /token=.*HttpOnly/i);
    assert.equal((await request(app).get("/api/user/account").set("Cookie", cookie.split(";")[0])).status, 200);

    assert.equal((await old.get("/api/user/account")).status, 401);
    await assert.rejects(login(app, "forgetful@test.dev"));
    await login(app, "forgetful@test.dev", "Newer@1234");
    assert.match(outbox.filter((m) => m.to === "forgetful@test.dev").at(-1).subject, /was changed/);
  });

  it("answers the same for an unknown address and sends nothing", async () => {
    const known = await forgot(app, "USER@test.dev");
    const unknown = await forgot(app, "nobody@test.dev");
    assert.equal(known.status, 202);
    assert.equal(unknown.status, 202);
    assert.deepEqual(known.body, unknown.body);
    await resetToken(app, "user@test.dev"); // by now an email to nobody@ would have been sent too
    assert.equal(outbox.filter((m) => m.to === "nobody@test.dev").length, 0);
  });

  it("accepts a link once, and drops the other links of that account", async () => {
    await createUser(app, "twice@test.dev");
    const first = await resetToken(app, "twice@test.dev");
    const second = await resetToken(app, "twice@test.dev");
    const codes = (await Promise.all([choose(second), choose(second)])).map((r) => r.status).sort();
    assert.deepEqual(codes, [200, 400]);
    assert.equal((await choose(first, "Other@1234")).status, 400);
    await login(app, "twice@test.dev", "Newer@1234");
  });

  it("refuses expired, made-up and malformed links, and never stores the token itself", async () => {
    await createUser(app, "slow@test.dev");
    const token = await resetToken(app, "slow@test.dev");
    const saved = await PasswordReset.findOne({ user: (await User.findOne({ email: "slow@test.dev" }))._id });
    assert.notEqual(saved.tokenHash, token);
    assert.ok(saved.expiresAt - Date.now() <= 60 * 60 * 1000);
    saved.expiresAt = new Date(Date.now() - 1000);
    await saved.save();
    for (const bad of [token, "x".repeat(43), "short", { $ne: null }, undefined]) {
      assert.equal((await choose(bad)).status, 400);
    }
    await login(app, "slow@test.dev");
  });

  it("keeps the link usable after a password that is too weak", async () => {
    await createUser(app, "weakling@test.dev");
    const token = await resetToken(app, "weakling@test.dev");
    assert.equal((await choose(token, "password")).status, 400);
    assert.equal((await choose(token)).status, 200);
  });

  it("drops open links when the password is changed or the account is removed", async () => {
    const changer = await signUp(app, "remembered@test.dev");
    const token = await resetToken(app, "remembered@test.dev");
    assert.equal((await changer.put("/api/user/reset").send({ password: PASSWORD, newPassword: "Newer@1234" })).status, 200);
    assert.equal((await choose(token, "Other@1234")).status, 400);

    await resetToken(app, "remembered@test.dev");
    await admin.delete(`/api/user/deleteUser/${changer.id}`);
    assert.equal(await PasswordReset.countDocuments({ user: changer.id }), 0);
  });

  it("limits requests per address, whether or not there is an account", async () => {
    const limited = makeApp({ forgot: 100, forgotEmail: 2 });
    for (const email of ["mod@test.dev", "nobody@test.dev"]) {
      const codes = [];
      for (let i = 0; i < 3; i++) codes.push((await forgot(limited, email)).status);
      assert.deepEqual(codes, [202, 202, 429]);
    }
  });

  it("says so in production when there is no mail server, instead of logging the link", async () => {
    const before = { nodeEnv: env.nodeEnv, smtpUrl: env.smtpUrl };
    Object.assign(env, { nodeEnv: "production", smtpUrl: "" });
    try {
      assert.equal((await forgot(app, "user@test.dev")).status, 503);
    } finally {
      Object.assign(env, before);
    }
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

  it("pages and searches users, with names and a total", async () => {
    const page = await admin.get("/api/user/list?limit=2");
    assert.equal(page.body.length, 2);
    assert.equal(Number(page.headers["x-total-count"]), await User.countDocuments());
    const next = await admin.get("/api/user/list?limit=2&skip=2");
    assert.ok(!next.body.some((u) => page.body.some((p) => p._id === u._id)));

    const byName = await admin.get("/api/user/list?q=mod%20person");
    assert.deepEqual(byName.body.map((u) => u.profile.userName), ["Mod Person"]);
    assert.equal((await admin.get("/api/user/list?q=user@test")).body.length, 1);
  });

  it("doesn't let moderators find out masked emails by searching", async () => {
    assert.deepEqual((await mod.get("/api/user/list?q=user@test")).body, []);
    assert.equal((await mod.get("/api/user/list?q=user%20person")).body.length, 1);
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

  it("refuses to start in production without a frontend address or a way to send email", () => {
    const good = { jwtSecret: "x".repeat(48), nodeEnv: "production", corsOrigins: ["https://blog.example"], emailVerification: true, smtpUrl: "smtps://mail.example", mailFrom: "a@blog.example" };
    assert.doesNotThrow(() => checkEnv(good));
    assert.throws(() => checkEnv({ ...good, corsOrigins: [] }), /CORS_ORIGINS/);
    assert.throws(() => checkEnv({ ...good, corsOrigins: ["*"] }), /CORS_ORIGINS/);
    assert.throws(() => checkEnv({ ...good, smtpUrl: "" }), /SMTP_URL/);
    assert.doesNotThrow(() => checkEnv({ ...good, smtpUrl: "", emailVerification: false }));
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
