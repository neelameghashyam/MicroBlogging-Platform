import jwt from "jsonwebtoken";
import User from "../models/user-model.js";
import Profile from "../models/profile-model.js";
import Post from "../models/post-model.js";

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
    console.log(err);
    res.status(500).json({ error: "something went wrong" });
  }
};

// Log in as any user without a password
devCntrl.loginAs = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    const token = jwt.sign({ userID: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "3d" });
    res.json({ token });
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "something went wrong" });
  }
};

export default devCntrl;
