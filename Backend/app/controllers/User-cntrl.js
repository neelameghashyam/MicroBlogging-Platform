import { validationResult } from "express-validator";
import bcryptjs from "bcryptjs";
import User from "../models/user-model.js";
import Profile from "../models/profile-model.js";
import Post from "../models/post-model.js";
import { setAuthCookie, clearAuthCookie } from "../middlewares/authentication.js";
import { removeMedia } from "../services/media.js";
import { serverError } from "../utils/http.js";

const userCtrl = {};

const SALT_ROUNDS = 12;
const INVALID_LOGIN = "invalid email / password";
// Compared against when the email is unknown, so both cases take the same time
const DUMMY_HASH = bcryptjs.hashSync("timing-equaliser-not-a-password", SALT_ROUNDS);

const emailTaken = (res, email) =>
    res.status(400).json({ errors: [{ type: "field", value: email, msg: "email already exists", path: "email", location: "body" }] });

userCtrl.register = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    const { email, password } = req.body;
    try {
        if (await User.exists({ email })) return emailTaken(res, email);
        const user = new User({ email, password: await bcryptjs.hash(password, SALT_ROUNDS) });
        await user.save();

        // The very first account becomes the admin. Checking for the oldest user after saving
        // means two sign-ups at the same moment can't both become admin.
        const oldest = await User.findOne().sort({ _id: 1 }).select("_id").lean();
        if (String(oldest._id) === String(user._id)) {
            user.role = "admin";
            await user.save();
        }
        res.status(201).json(user);
    } catch (err) {
        if (err.code === 11000) return emailTaken(res, email); // signed up twice at the same moment
        serverError(res, err);
    }
};

userCtrl.login = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    const { email, password } = req.body;
    try {
        const user = await User.findOne({ email });
        let valid = await bcryptjs.compare(password, user ? user.password : DUMMY_HASH);
        // Passwords used to be trimmed before hashing, so accept the trimmed form for old accounts
        if (!valid && user && password.trim() !== password) {
            valid = await bcryptjs.compare(password.trim(), user.password);
        }
        if (!user || !valid) {
            return res.status(401).json({ error: INVALID_LOGIN });
        }
        setAuthCookie(res, user);
        res.json({ message: "Logged in" });
    } catch (err) {
        serverError(res, err);
    }
};

userCtrl.logout = (req, res) => {
    clearAuthCookie(res);
    res.json({ message: "Logged out" });
};

userCtrl.resetPassword = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    const { password, newPassword } = req.body;
    try {
        const user = await User.findById(req.userID);
        if (!user) return res.status(401).json({ error: "Please log in." });
        const valid = await bcryptjs.compare(password, user.password)
            || (password.trim() !== password && await bcryptjs.compare(password.trim(), user.password));
        if (!valid) {
            return res.status(400).json({ error: "Current password is incorrect." });
        }
        user.password = await bcryptjs.hash(newPassword, SALT_ROUNDS);
        // Ends every session, including this one: the user logs in again with the new password
        user.tokenVersion = (user.tokenVersion || 0) + 1;
        await user.save();
        clearAuthCookie(res);
        res.status(200).json({ message: "password reset sucessfully" });
    } catch (err) {
        serverError(res, err);
    }
};

userCtrl.account = async (req, res) => {
    try {
        const user = await User.findById(req.userID);
        if (!user) return res.status(401).json({ error: "Please log in." });
        res.json(user);
    } catch (err) {
        serverError(res, err);
    }
};

// a***@example.com: moderators can tell accounts apart without seeing full addresses
const maskEmail = (email) => {
    const [name, domain] = String(email).split("@");
    return `${name.slice(0, 1)}***@${domain || ""}`;
};

userCtrl.allUsers = async (req, res) => {
    try {
        const users = (await User.find().sort({ createdAt: 1 })).map((u) => u.toJSON());
        if (req.role !== "admin") users.forEach((u) => { u.email = maskEmail(u.email); });
        res.status(200).json(users);
    } catch (err) {
        serverError(res, err);
    }
};

// Removes the account and everything that belongs to it
userCtrl.destroy = async (req, res) => {
    try {
        const { id } = req.params;
        if (id === req.userID) {
            return res.status(400).json({ error: "You can't delete your own account" });
        }

        const user = await User.findByIdAndDelete(id);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        const [profile, posts] = await Promise.all([
            Profile.findOneAndDelete({ user: id }),
            Post.find({ user: id }).select("file").lean(),
        ]);
        await Promise.all([
            Post.deleteMany({ user: id }),
            Post.updateMany({}, { $pull: { comments: { user: user._id }, likes: user._id } }),
            Profile.updateMany({}, { $pull: { followers: id, following: id } }),
            removeMedia(profile?.file),
            ...posts.map((p) => removeMedia(p.file)),
        ]);
        res.status(200).json(user);
    } catch (err) {
        serverError(res, err);
    }
};

userCtrl.changeRole = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const { id } = req.params;
        if (id === req.userID) {
            return res.status(400).json({ error: "you cant change your role" });
        }
        // Only the role can be changed here
        const user = await User.findByIdAndUpdate(id, { role: req.body.role }, { returnDocument: "after", runValidators: true });
        if (!user) return res.status(404).json({ error: "User not found" });
        res.json(user);
    } catch (err) {
        serverError(res, err);
    }
};

export default userCtrl;
