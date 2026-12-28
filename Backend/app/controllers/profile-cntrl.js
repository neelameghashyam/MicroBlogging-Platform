import mongoose from "mongoose";
import Profile from "../models/profile-model.js";
import { validationResult } from "express-validator";
import { saveMedia, removeMedia, MediaError } from "../services/media.js";
import { paging, searchTerm, serverError } from "../utils/http.js";

const profileCntrl = {};

// Create Profile
profileCntrl.create = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { userName, bio } = req.body;
  let file;
  try {
    const pro_exist = await Profile.exists({ user: req.userID });
    if (pro_exist) {
      return res.status(400).json({ error: "User has already created a profile" });
    }

    // The profile picture is stored in the database
    if (req.file) file = await saveMedia(req.file, { owner: req.userID });

    const profile = new Profile({ userName, bio, file, user: req.userID });
    await profile.save();
    res.status(201).json(profile);
  } catch (err) {
    if (err instanceof MediaError) return res.status(400).json({ error: err.message });
    await removeMedia(file);
    if (err.code === 11000) return res.status(400).json({ error: "User has already created a profile" });
    serverError(res, err);
  }
};

// Edit Profile (always the logged-in user's own profile)
profileCntrl.edit = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const userID = req.userID;
  const body = req.body;
  let file;
  try {
    const profile = await Profile.findOne({ user: userID });
    if (!profile) {
      return res.status(404).json({ error: "Profile not found" });
    }

    // A new picture replaces the old one, which is then deleted
    const oldFile = profile.file;
    if (req.file) {
      file = await saveMedia(req.file, { owner: userID });
      profile.file = file;
    }

    if (body.userName !== undefined) profile.userName = body.userName;
    // An empty bio clears it
    if (body.bio !== undefined) profile.bio = body.bio;

    await profile.save();
    if (file) await removeMedia(oldFile);
    res.status(200).json(profile);
  } catch (err) {
    if (err instanceof MediaError) return res.status(400).json({ error: err.message });
    await removeMedia(file);
    serverError(res, err);
  }
};

// Get User Profile
profileCntrl.getUser = async (req, res) => {
  try {
    const profile = await Profile.findOne({ user: req.params.id });
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    res.status(200).json(profile);
  } catch (err) {
    serverError(res, err);
  }
};

// Checks both profiles exist. Answers and returns false when one is missing.
const bothProfiles = async (req, res) => {
  const { id } = req.params;
  if (id === req.userID) {
    res.status(400).json({ error: "You can't follow yourself" });
    return false;
  }
  const [target, mine] = await Promise.all([Profile.exists({ user: id }), Profile.exists({ user: req.userID })]);
  if (!target) {
    res.status(404).json({ error: "This person has no profile yet" });
    return false;
  }
  if (!mine) {
    res.status(400).json({ error: "Create your profile before following people" });
    return false;
  }
  return true;
};

// Follow and unfollow always answer, and are safe to repeat ($addToSet / $pull)
profileCntrl.follow = async (req, res) => {
  const { id } = req.params;
  try {
    if (!(await bothProfiles(req, res))) return;
    await Promise.all([
      Profile.updateOne({ user: id }, { $addToSet: { followers: req.userID } }),
      Profile.updateOne({ user: req.userID }, { $addToSet: { following: id } }),
    ]);
    res.status(200).json("Followed successfully");
  } catch (err) {
    serverError(res, err);
  }
};

profileCntrl.unfollow = async (req, res) => {
  const { id } = req.params;
  try {
    if (!(await bothProfiles(req, res))) return;
    await Promise.all([
      Profile.updateOne({ user: id }, { $pull: { followers: req.userID } }),
      Profile.updateOne({ user: req.userID }, { $pull: { following: id } }),
    ]);
    res.status(200).json("Unfollowed successfully");
  } catch (err) {
    serverError(res, err);
  }
};

const validIds = (ids) => ids.filter((id) => /^[a-f0-9]{24}$/i.test(id));

// One page of everyone else's profiles. ?q= searches name and bio.
// ?relation=followers|following|suggested limits it to your followers, the people you follow,
// or the people you don't follow yet.
profileCntrl.Allprofiles = async (req, res) => {
  try {
    const { relation, q } = req.query;
    const and = [{ user: { $ne: req.userID } }];
    if (["followers", "following", "suggested"].includes(relation)) {
      const me = await Profile.findOne({ user: req.userID }).select("followers following").lean();
      const ids = validIds((relation === "followers" ? me?.followers : me?.following) || []);
      and.push({ user: relation === "suggested" ? { $nin: ids } : { $in: ids } });
    }
    const term = searchTerm(q);
    if (term) and.push({ $or: [{ userName: term }, { bio: term }] });
    const { skip, limit } = paging(req.query);
    const profiles = await Profile.find({ $and: and }).sort({ createdAt: 1, _id: 1 }).skip(skip).limit(limit);
    res.status(200).json(profiles);
  } catch (err) {
    serverError(res, err);
  }
};

// Names and pictures for up to 100 user ids (?ids=a,b,c), to show next to posts and comments
profileCntrl.lookup = async (req, res) => {
  try {
    const ids = validIds(String(req.query.ids || "").split(",")).slice(0, 100).map((id) => new mongoose.Types.ObjectId(id));
    res.status(200).json(await Profile.find({ user: { $in: ids } }).select("-_id user userName file").lean());
  } catch (err) {
    serverError(res, err);
  }
};

export default profileCntrl;
