import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { checkSchema } from "express-validator";
import env from "./config/env.js";
import userCtrl from "./app/controllers/User-cntrl.js";
import profileCntrl from "./app/controllers/profile-cntrl.js";
import postCntrl from "./app/controllers/posts-cntrl.js";
import mediaCntrl from "./app/controllers/media-cntrl.js";
import devCntrl from "./app/controllers/dev-cntrl.js";
import { userRegisterSchema, userLoginSchema, userResetPassSchema, userRoleSchema, userVerifySchema, userForgotSchema, userNewPassSchema } from "./app/validators/user-validation.js";
import proflieSchema from "./app/validators/Profile-Validation.js";
import { postSchemaValidation, commentSchemaValidation } from "./app/validators/post-validation.js";
import authenticateUser from "./app/middlewares/authentication.js";
import authorization from "./app/middlewares/authorization.js";
import devOnly, { devSwitcherEnabled } from "./app/middlewares/devOnly.js";
import upload, { uploadErrors } from "./app/middlewares/multer.js";
import { createRateLimits, errorHandler, notFound, requireAjaxHeader, validId } from "./app/middlewares/security.js";

// Builds the API without starting it, so tests can use it directly.
// options.rateLimits lowers the limits in tests.
export const createApp = (options = {}) => {
  const app = express();
  const limits = createRateLimits(options.rateLimits);
  if (env.trustProxy) app.set("trust proxy", env.trustProxy);

  // Security headers. Pictures are loaded by the frontend on another port of the same site.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
  // Only the frontend's own address may call the API from a browser, with the session cookie
  app.use(cors({ origin: env.corsOrigins, credentials: true, exposedHeaders: ["X-Total-Count"] }));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use(requireAjaxHeader);

  const all = ["admin", "moderator", "user"];

  // Uploaded pictures and videos, stored in MongoDB. Logged-in users only.
  app.get("/api/media/:id/:name", authenticateUser, mediaCntrl.show);
  app.get("/api/media/:id", authenticateUser, mediaCntrl.show);

  app.use("/api", limits.api);

  // User routes
  app.post("/api/user/register", limits.register, checkSchema(userRegisterSchema), limits.registerEmail, userCtrl.register);
  app.post("/api/user/verify", limits.authPerIp, limits.loginFailures, checkSchema(userVerifySchema), userCtrl.verify);
  app.post("/api/user/login", limits.authPerIp, limits.loginFailures, checkSchema(userLoginSchema), userCtrl.login);
  app.post("/api/user/logout", userCtrl.logout);
  app.put("/api/user/reset", authenticateUser, limits.loginFailures, checkSchema(userResetPassSchema), userCtrl.resetPassword);
  app.post("/api/user/forgot", limits.forgot, checkSchema(userForgotSchema), limits.forgotEmail, userCtrl.forgotPassword);
  app.post("/api/user/new-password", limits.authPerIp, checkSchema(userNewPassSchema), userCtrl.newPassword);
  app.get("/api/user/session", userCtrl.session);
  app.get("/api/user/account", authenticateUser, userCtrl.account);
  app.get("/api/user/list", authenticateUser, authorization(["admin", "moderator"]), userCtrl.allUsers);
  app.delete("/api/user/deleteUser/:id", authenticateUser, authorization(["admin"]), validId("id"), userCtrl.destroy);
  app.put("/api/user/role/:id", authenticateUser, authorization(["admin"]), validId("id"), checkSchema(userRoleSchema), userCtrl.changeRole);

  // Profile routes
  app.post("/api/profile/create", authenticateUser, upload.single("file"), checkSchema(proflieSchema), profileCntrl.create);
  app.put("/api/profile/edit/:id", authenticateUser, upload.single("file"), checkSchema(proflieSchema), profileCntrl.edit);
  app.get("/api/profile/get/:id", authenticateUser, validId("id"), profileCntrl.getUser);
  app.put("/api/profile/follow/:id", authenticateUser, validId("id"), profileCntrl.follow);
  app.put("/api/profile/unfollow/:id", authenticateUser, validId("id"), profileCntrl.unfollow);
  app.get("/api/profiles", authenticateUser, profileCntrl.Allprofiles);
  app.get("/api/profiles/lookup", authenticateUser, profileCntrl.lookup);

  // Post routes
  app.post("/api/post/create", authenticateUser, upload.single("file"), checkSchema(postSchemaValidation), postCntrl.create);
  app.put("/api/post/edit/:id", authenticateUser, authorization(all), validId("id"), upload.single("file"), checkSchema(postSchemaValidation), postCntrl.edit);
  app.put("/api/post/like/:id", authenticateUser, validId("id"), postCntrl.likes);
  app.get("/api/post/get-posts/:id", authenticateUser, validId("id"), postCntrl.getPostsOfUser);
  app.get("/api/post/get/:id", authenticateUser, validId("id"), postCntrl.getPost);
  app.get("/api/post/saved", authenticateUser, postCntrl.savedPosts);
  app.put("/api/post/save/:id", authenticateUser, validId("id"), postCntrl.save);
  app.delete("/api/post/save/:id", authenticateUser, validId("id"), postCntrl.unsave);
  app.get("/api/post/all-posts", authenticateUser, postCntrl.allPosts);
  app.get("/api/post/feed", authenticateUser, postCntrl.feed);
  app.get("/api/post/stats", authenticateUser, postCntrl.stats);
  app.get("/api/post/topics", authenticateUser, postCntrl.topics);
  app.put("/api/post/comments/:id", authenticateUser, validId("id"), checkSchema(commentSchemaValidation), postCntrl.comment);
  app.put("/api/post/remove-comment/:id", authenticateUser, validId("id", "postId"), postCntrl.deleteComment);
  app.delete("/api/post/delete/:id", authenticateUser, authorization(all), validId("id"), postCntrl.deletePost);

  // Dev user switcher (passwordless login, local development only)
  if (devSwitcherEnabled()) {
    app.get("/api/dev/users", devOnly, devCntrl.users);
    app.post("/api/dev/login/:id", devOnly, devCntrl.loginAs);
  }

  app.use(uploadErrors);
  app.use(notFound);
  app.use(errorHandler);
  return app;
};

export default createApp;
