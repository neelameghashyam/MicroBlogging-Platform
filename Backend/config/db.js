import mongoose from "mongoose";
import User from "../app/models/user-model.js";
import Profile from "../app/models/profile-model.js";
import Post from "../app/models/post-model.js";
import PendingUser from "../app/models/pending-user-model.js";
import Bookmark from "../app/models/bookmark-model.js";
import PasswordReset from "../app/models/password-reset-model.js";

// Connects and makes sure the indexes exist (unique emails, one profile per user).
// Throws when the database can't be reached, so the server doesn't start half-working.
const configDb = async (url) => {
  await mongoose.connect(url, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([User.init(), Profile.init(), Post.init(), PendingUser.init(), Bookmark.init(), PasswordReset.init()]);
  console.log("Connected to db:", mongoose.connection.name);
};

export default configDb;
