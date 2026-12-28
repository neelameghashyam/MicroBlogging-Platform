import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { useTestDb, makeApp, signUp, PNG } from "./helpers.js";
import Bookmark from "../app/models/bookmark-model.js";
import Profile from "../app/models/profile-model.js";

await useTestDb("content");
const app = makeApp();
let admin, mod, ann, ben, noProfile;

const post = async (c, title, body = "Some text", keywords = "") =>
  (await c.post("/api/post/create").send({ title, body, keywords })).body;

before(async () => {
  admin = await signUp(app, "admin@test.dev", "Admin Person");
  mod = await signUp(app, "mod@test.dev", "Mod Person");
  ann = await signUp(app, "ann@test.dev", "Ann Writer");
  ben = await signUp(app, "ben@test.dev", "Ben Reader");
  noProfile = await signUp(app, "plain@test.dev");
  await admin.put(`/api/user/role/${mod.id}`).send({ role: "moderator" });
});

describe("profiles", () => {
  it("allows only one profile per user", async () => {
    const res = await ann.post("/api/profile/create").field("userName", "Second Profile");
    assert.equal(res.status, 400);
  });

  it("ignores followers and following sent when creating a profile", async () => {
    const c = await signUp(app, "sneaky@test.dev");
    const res = await c.post("/api/profile/create").send({ userName: "Sneaky One", followers: [ann.id, ben.id] });
    assert.equal(res.status, 201);
    assert.deepEqual(res.body.followers, []);
  });

  it("can clear the bio", async () => {
    await ann.put(`/api/profile/edit/${ann.id}`).send({ userName: "Ann Writer", bio: "Hello" });
    const res = await ann.put(`/api/profile/edit/${ann.id}`).send({ userName: "Ann Writer", bio: "" });
    assert.equal(res.body.bio, "");
  });

  it("only ever edits your own profile, whatever id is in the URL", async () => {
    await ben.put(`/api/profile/edit/${ann.id}`).send({ userName: "Ben Reader" });
    assert.equal((await Profile.findOne({ user: ann.id })).userName, "Ann Writer");
  });

  it("lists everyone except yourself", async () => {
    const res = await ann.get("/api/profiles");
    assert.ok(res.body.every((p) => p.user !== ann.id));
    assert.ok(res.body.some((p) => p.user === ben.id));
  });

  it("pages and searches people", async () => {
    const one = (await ann.get("/api/profiles?limit=1")).body;
    const two = (await ann.get("/api/profiles?limit=1&skip=1")).body;
    assert.equal(one.length, 1);
    assert.notEqual(one[0]._id, two[0]._id);
    assert.deepEqual((await ann.get("/api/profiles?q=ben%20r")).body.map((p) => p.userName), ["Ben Reader"]);
  });

  it("looks up names for a list of ids and nothing more", async () => {
    const res = await ann.get(`/api/profiles/lookup?ids=${ben.id},${ann.id},not-an-id,${noProfile.id}`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.map((p) => p.userName).sort(), ["Ann Writer", "Ben Reader"]);
    assert.ok(res.body.every((p) => !("followers" in p) && !("bio" in p)));
    assert.deepEqual((await ann.get("/api/profiles/lookup")).body, []);
  });

  it("answers 400 for an invalid id and 404 for a missing profile", async () => {
    assert.equal((await ann.get("/api/profile/get/nope")).status, 400);
    assert.equal((await ann.get(`/api/profile/get/${noProfile.id}`)).status, 404);
  });
});

describe("follow and unfollow", () => {
  it("always answers and never adds duplicates", async () => {
    const results = await Promise.all([1, 2, 3].map(() => ben.put(`/api/profile/follow/${ann.id}`)));
    assert.ok(results.every((r) => r.status === 200));
    assert.equal((await ben.put(`/api/profile/follow/${ann.id}`)).status, 200);
    const annProfile = await Profile.findOne({ user: ann.id });
    assert.equal(annProfile.followers.filter((id) => id === ben.id).length, 1);
  });

  it("unfollows, also when not following", async () => {
    assert.equal((await ben.put(`/api/profile/unfollow/${ann.id}`)).status, 200);
    assert.equal((await ben.put(`/api/profile/unfollow/${ann.id}`)).status, 200);
    assert.ok(!(await Profile.findOne({ user: ann.id })).followers.includes(ben.id));
    await ben.put(`/api/profile/follow/${ann.id}`);
  });

  it("lists followers, people followed and suggestions", async () => {
    const names = async (c, relation) => (await c.get(`/api/profiles?relation=${relation}`)).body.map((p) => p.userName);
    assert.deepEqual(await names(ann, "followers"), ["Ben Reader"]);
    assert.deepEqual(await names(ben, "following"), ["Ann Writer"]);
    const suggested = await names(ben, "suggested");
    assert.ok(suggested.includes("Mod Person") && !suggested.includes("Ann Writer") && !suggested.includes("Ben Reader"));
  });

  it("refuses yourself, people without a profile, and you without a profile", async () => {
    assert.equal((await ben.put(`/api/profile/follow/${ben.id}`)).status, 400);
    assert.equal((await ben.put(`/api/profile/follow/${noProfile.id}`)).status, 404);
    assert.equal((await noProfile.put(`/api/profile/follow/${ann.id}`)).status, 400);
    assert.equal((await ben.put("/api/profile/follow/xyz")).status, 400);
  });
});

describe("posts", () => {
  let first;
  before(async () => {
    first = await post(ann, "Morning sketch", "Pencil drawing", "Art, #Sketching");
    await post(ann, "Second post", "Gardening notes", "garden");
    await post(admin, "Admin news", "Welcome everyone", "news, art");
  });

  it("answers an empty list, not 404, for a user without posts", async () => {
    const res = await ann.get(`/api/post/get-posts/${ben.id}`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, []);
  });

  it("takes the author from the session, not the request", async () => {
    const res = await ben.post("/api/post/create").send({ title: "Mine", body: "Really mine", user: ann.id });
    assert.equal(res.body.user, ben.id);
    await ben.delete(`/api/post/delete/${res.body._id}`);
  });

  it("pages, newest first", async () => {
    const page1 = (await ann.get("/api/post/all-posts?limit=2&page=1")).body;
    const page2 = (await ann.get("/api/post/all-posts?limit=2&page=2")).body;
    assert.equal(page1.length, 2);
    assert.equal(page1[0].title, "Admin news");
    assert.ok(page2.length >= 1);
    assert.ok(!page2.some((p) => page1.some((q) => q._id === p._id)));
  });

  it("searches titles, text and author names, safely", async () => {
    const byText = (await ann.get("/api/post/all-posts?q=garden")).body;
    assert.deepEqual(byText.map((p) => p.title), ["Second post"]);
    const byAuthor = (await ann.get("/api/post/all-posts?q=admin%20person")).body;
    assert.deepEqual(byAuthor.map((p) => p.title), ["Admin news"]);
    const regexy = await ann.get("/api/post/all-posts?q=(a%2B)%2B%24");
    assert.equal(regexy.status, 200);
  });

  it("filters by topic, ignoring case and #", async () => {
    const art = (await ann.get("/api/post/all-posts?topic=art")).body.map((p) => p.title).sort();
    assert.deepEqual(art, ["Admin news", "Morning sketch"]);
    const sketching = (await ann.get("/api/post/all-posts?topic=sketching")).body;
    assert.equal(sketching.length, 1);
  });

  it("counts topics once per post", async () => {
    const topics = (await ann.get("/api/post/topics")).body;
    assert.deepEqual(topics.find((t) => t.name === "art"), { name: "art", count: 2 });
  });

  it("likes and unlikes without double counting", async () => {
    await Promise.all([ben.put(`/api/post/like/${first._id}`), ben.put(`/api/post/like/${first._id}`)]);
    const likes = (await ann.get(`/api/post/get-posts/${ann.id}`)).body.find((p) => p._id === first._id).likes;
    assert.ok(likes.filter((id) => id === ben.id).length <= 1);
    assert.equal((await ann.put("/api/post/like/0123456789abcdef01234567")).status, 404);
  });

  it("sorts by popularity", async () => {
    await mod.put(`/api/post/comments/${first._id}`).send({ body: "Nice" });
    await admin.put(`/api/post/like/${first._id}`);
    const popular = (await ann.get("/api/post/all-posts?sort=popular&limit=1")).body;
    assert.equal(popular[0]._id, first._id);
  });

  it("returns the post with the new comment", async () => {
    const res = await ben.put(`/api/post/comments/${first._id}`).send({ body: "Lovely work" });
    assert.equal(res.status, 200);
    assert.equal(res.body.comments.at(-1).body, "Lovely work");
    assert.equal(res.body.comments.at(-1).user, ben.id);
  });

  it("lets only the author or a moderator remove a comment", async () => {
    const comment = (await ben.put(`/api/post/comments/${first._id}`).send({ body: "Remove me" })).body.comments.at(-1);
    assert.equal((await ann.put(`/api/post/remove-comment/${comment._id}`).send({ postId: first._id })).status, 403);
    assert.equal((await ben.put(`/api/post/remove-comment/${comment._id}`).send({ postId: { $ne: null } })).status, 400);
    assert.equal((await mod.put(`/api/post/remove-comment/${comment._id}`).send({ postId: first._id })).status, 200);
  });

  it("lets only the author, a moderator or an admin edit and delete", async () => {
    const edit = { title: "Changed", body: "Changed" };
    assert.equal((await ben.put(`/api/post/edit/${first._id}`).send(edit)).status, 404);
    assert.equal((await ben.delete(`/api/post/delete/${first._id}`)).status, 404);
    assert.equal((await mod.put(`/api/post/edit/${first._id}`).send({ ...edit, title: "Morning sketch" })).status, 200);
    const temp = await post(ann, "Temporary");
    assert.equal((await admin.delete(`/api/post/delete/${temp._id}`)).status, 200);
  });

  it("never returns more than 50 posts at once", async () => {
    const { default: Post } = await import("../app/models/post-model.js");
    await Post.insertMany(Array.from({ length: 55 }, (_, i) => ({ title: `Bulk ${i}`, body: "x", user: mod.id })));
    assert.equal((await ann.get("/api/post/all-posts")).body.length, 50);
    assert.equal((await ann.get("/api/post/all-posts?limit=9999")).body.length, 50);
    assert.equal((await ann.get(`/api/post/get-posts/${mod.id}?skip=50`)).body.length, 5);
    assert.equal((await ann.get("/api/post/all-posts?skip=-5&limit=abc")).status, 200);
    assert.deepEqual((await mod.get("/api/post/stats")).body, { posts: 55, likes: 0, comments: 0 });
    assert.deepEqual((await noProfile.get("/api/post/stats")).body, { posts: 0, likes: 0, comments: 0 });
    await Post.deleteMany({ title: /^Bulk/ });
  });

  it("validates posts and comments", async () => {
    assert.equal((await ann.post("/api/post/create").send({ title: "", body: "x" })).status, 400);
    assert.equal((await ann.put(`/api/post/comments/${first._id}`).send({ body: "  " })).status, 400);
    assert.equal((await ann.put("/api/post/edit/bad-id").send({ title: "a", body: "b" })).status, 400);
  });
});

describe("single post and saved posts", () => {
  let one, two;
  const savedBy = async (c) => (await c.get("/api/post/saved")).body.map((p) => p.title);
  before(async () => {
    one = await post(ann, "Keep one");
    two = await post(ann, "Keep two");
  });

  it("returns one post, 404 when missing, 400 for a bad id, 401 for visitors", async () => {
    const res = await ben.get(`/api/post/get/${one._id}`);
    assert.equal(res.body.title, "Keep one");
    assert.equal(res.body.saved, false);
    assert.equal((await ben.get("/api/post/get/0123456789abcdef01234567")).status, 404);
    assert.equal((await ben.get("/api/post/get/bad-id")).status, 400);
    assert.equal((await request(app).get(`/api/post/get/${one._id}`)).status, 401);
    assert.equal((await request(app).get("/api/post/saved")).status, 401);
  });

  it("saves once, also when asked twice at the same moment, last saved first", async () => {
    const twice = await Promise.all([1, 2].map(() => ben.put(`/api/post/save/${one._id}`)));
    assert.deepEqual(twice.map((r) => r.status), [200, 200]);
    await ben.put(`/api/post/save/${two._id}`);
    assert.deepEqual(await savedBy(ben), ["Keep two", "Keep one"]);
    assert.deepEqual((await ben.get("/api/post/saved?limit=1&skip=1")).body.map((p) => p.title), ["Keep one"]);
    assert.equal((await ben.put("/api/post/save/0123456789abcdef01234567")).status, 404);
  });

  it("keeps saved posts private", async () => {
    assert.deepEqual(await savedBy(ann), []);
    const seen = async (c) => (await c.get(`/api/post/get-posts/${ann.id}`)).body.find((p) => p._id === one._id);
    assert.equal((await seen(ben)).saved, true);
    assert.equal((await seen(ann)).saved, false);
  });

  it("unsaves only for yourself, and is safe to repeat", async () => {
    await mod.put(`/api/post/save/${one._id}`);
    await ben.delete(`/api/post/save/${one._id}`);
    assert.equal((await ben.delete(`/api/post/save/${one._id}`)).status, 200);
    assert.deepEqual(await savedBy(ben), ["Keep two"]);
    assert.deepEqual(await savedBy(mod), ["Keep one"]);
  });

  it("removes bookmarks together with the post or the account", async () => {
    await ann.delete(`/api/post/delete/${one._id}`);
    assert.equal(await Bookmark.countDocuments({ post: one._id }), 0);
    const gone = await signUp(app, "gone@test.dev", "Gone Person");
    const theirs = await post(gone, "Theirs");
    await gone.put(`/api/post/save/${two._id}`);
    await ben.put(`/api/post/save/${theirs._id}`);
    await admin.delete(`/api/user/deleteUser/${gone.id}`);
    assert.equal(await Bookmark.countDocuments({ $or: [{ user: gone.id }, { post: theirs._id }] }), 0);
    assert.deepEqual(await savedBy(ben), ["Keep two"]);
  });
});

describe("feed", () => {
  it("shows posts from followed people only, in one request", async () => {
    const feed = (await ben.get("/api/post/feed")).body;
    assert.ok(feed.length > 0);
    assert.ok(feed.every((p) => p.user === ann.id));
    const paged = (await ben.get("/api/post/feed?limit=1")).body;
    assert.equal(paged.length, 1);
  });

  it("is empty when following nobody", async () => {
    assert.deepEqual((await noProfile.get("/api/post/feed")).body, []);
  });
});

describe("media", () => {
  it("stores an upload and serves it to logged-in users only", async () => {
    const created = await ann.post("/api/post/create").field("title", "With picture").field("body", "See picture").attach("file", PNG, "pic.png");
    assert.equal(created.status, 201);
    assert.match(created.body.file, /^\/api\/media\/[a-f0-9]{24}\/pic\.png$/);

    const mine = await ben.get(created.body.file);
    assert.equal(mine.status, 200);
    assert.equal(mine.headers["content-type"], "image/png");
    assert.ok(Buffer.compare(mine.body, PNG) === 0);
    assert.equal((await request(app).get(created.body.file)).status, 401);
  });

  it("refuses files that aren't pictures or videos", async () => {
    const res = await ann.post("/api/post/create").field("title", "Bad").field("body", "Bad file").attach("file", Buffer.from("<svg onload=alert(1)>"), "x.png");
    assert.equal(res.status, 400);
  });
});
