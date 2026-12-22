import mongoose from "mongoose";
import User from "../models/user-model.js";
import Profile from "../models/profile-model.js";
import Post from "../models/post-model.js";
import { setAuthCookie } from "../middlewares/authentication.js";
import { serverError } from "../utils/http.js";

const devCntrl = {};

// List users for the dev switcher
devCntrl.users = async (req, res) => {
  try {
    const [users, profiles, postCounts] = await Promise.all([
      User.find().sort({ createdAt: 1 }),
      Profile.find({}, "user userName"),
      Post.aggregate([{ $group: { _id: "$user", count: { $sum: 1 } } }]),
    ]);
    const names = new Map(profiles.map((p) => [String(p.user), p.userName]));
    const counts = new Map(postCounts.map((p) => [String(p._id), p.count]));
    res.json(
      users.map((u) => ({
        _id: u._id,
        email: u.email,
        role: u.role,
        userName: names.get(String(u._id)) || null,
        posts: counts.get(String(u._id)) || 0,
      }))
    );
  } catch (err) {
    serverError(res, err);
  }
};

// Log in as any user without a password
devCntrl.loginAs = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: "Invalid id" });
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    setAuthCookie(res, user);
    res.json({ message: "Logged in" });
  } catch (err) {
    serverError(res, err);
  }
};

export default devCntrl;
