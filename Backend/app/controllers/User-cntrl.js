import crypto from "crypto";
import { validationResult } from "express-validator";
import bcryptjs from "bcryptjs";
import User from "../models/user-model.js";
import Profile from "../models/profile-model.js";
import Post from "../models/post-model.js";
import Bookmark from "../models/bookmark-model.js";
import PendingUser from "../models/pending-user-model.js";
import PasswordReset from "../models/password-reset-model.js";
import env from "../../config/env.js";
import { AUTH_COOKIE, clearAuthCookie, findSession, setAuthCookie } from "../middlewares/authentication.js";
import { canSendMail, sendAlreadyRegistered, sendPasswordChanged, sendPasswordReset, sendVerification } from "../services/mail.js";
import { removeMedia } from "../services/media.js";
import { paging, searchTerm, serverError } from "../utils/http.js";

const userCtrl = {};

const SALT_ROUNDS = 12;
const INVALID_LOGIN = "invalid email / password";
// Compared against when the email is unknown, so both cases take the same time
const DUMMY_HASH = bcryptjs.hashSync("timing-equaliser-not-a-password", SALT_ROUNDS);

const VERIFY_HOURS = 24;
const RESET_HOURS = 1;

const hoursFromNow = (hours) => new Date(Date.now() + hours * 60 * 60 * 1000);
const newToken = () => crypto.randomBytes(32).toString("base64url");

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const emailTaken = (res, email) =>
    res.status(400).json({ errors: [{ type: "field", value: email, msg: "email already exists", path: "email", location: "body" }] });

// Saves the account. The very first one becomes the admin: checking for the oldest user after
// saving means two sign-ups at the same moment can't both become admin.
const createAccount = async (email, passwordHash) => {
    const user = await User.create({ email, password: passwordHash });
    const oldest = await User.findOne().sort({ _id: 1 }).select("_id").lean();
    if (String(oldest._id) === String(user._id)) {
        user.role = "admin";
        await user.save();
    }
    return user;
};

userCtrl.register = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    const { email, password } = req.body;
    try {
        // Always hashed, so known and unknown addresses take the same time
        const passwordHash = await bcryptjs.hash(password, SALT_ROUNDS);
        const taken = await User.exists({ email });

        if (!env.emailVerification) {
            if (taken) return emailTaken(res, email);
            return res.status(201).json(await createAccount(email, passwordHash));
        }

        if (taken) {
            sendAlreadyRegistered(email);
        } else {
            const token = newToken();
            await PendingUser.create({
                email,
                password: passwordHash,
                tokenHash: hashToken(token), // like passwords, the token itself is never stored
                expiresAt: hoursFromNow(VERIFY_HOURS),
            });
            sendVerification(email, token);
        }
        // The same answer either way: only the owner of the inbox learns whether there is an account
        res.status(202).json({ message: "Check your email to finish creating your account." });
    } catch (err) {
        if (err.code === 11000) return emailTaken(res, email); // signed up twice at the same moment
        serverError(res, err);
    }
};

// Creates the account from the emailed link and logs in. The password is asked again because
// anyone can sign up with somebody else's address: without it, the owner of that address
// could open the link and activate an account whose password a stranger knows.
userCtrl.verify = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    const { token, password } = req.body;
    try {
        const pending = await PendingUser.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
        if (!pending) {
            return res.status(400).json({ error: "This link has expired or was already used. Log in, or sign up again." });
        }
        if (!(await bcryptjs.compare(password, pending.password))) {
            return res.status(401).json({ error: "That isn't the password you signed up with." });
        }
        const user = await createAccount(pending.email, pending.password);
        await PendingUser.deleteMany({ email: pending.email });
        setAuthCookie(res, user);
        res.status(201).json(user);
    } catch (err) {
        if (err.code === 11000) return res.status(400).json({ error: "This account is already active. Log in instead." });
        serverError(res, err);
    }
};

// Who is logged in, if anyone. Unlike /account this is not an error for visitors.
userCtrl.session = async (req, res) => {
    try {
        const { user, error } = await findSession(req);
        const hadCookie = Boolean(req.cookies?.[AUTH_COOKIE]);
        if (!user && hadCookie) clearAuthCookie(res);
        res.json({ user: user || null, message: !user && hadCookie ? error : null });
    } catch (err) {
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
        await PasswordReset.deleteMany({ user: user._id });
        clearAuthCookie(res);
        res.status(200).json({ message: "password reset sucessfully" });
    } catch (err) {
        serverError(res, err);
    }
};

const emailResetLink = async (user) => {
    const token = newToken();
    await PasswordReset.create({ user: user._id, tokenHash: hashToken(token), expiresAt: hoursFromNow(RESET_HOURS) });
    sendPasswordReset(user.email, token);
};

// Emails a link for choosing a new password
userCtrl.forgotPassword = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    if (!canSendMail()) {
        return res.status(503).json({ error: "This site can't send emails, so passwords can't be reset here." });
    }
    try {
        const user = await User.findOne({ email: req.body.email }).select("email").lean();
        // Answered before the link is made: neither the answer nor its timing tells whether there is an account
        res.status(202).json({ message: "If there is an account for this address, a link is on its way." });
        if (user) emailResetLink(user).catch((err) => console.error("Could not create a reset link:", err.message));
    } catch (err) {
        serverError(res, err);
    }
};

// Sets the new password from the emailed link and logs in. Logging in here also means that
// somebody who guessed too often before resetting isn't still locked out of the login page.
userCtrl.newPassword = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    const { token, newPassword } = req.body;
    try {
        // Hashed first, so the link isn't used up if this fails. Deleting makes it work only once.
        const password = await bcryptjs.hash(newPassword, SALT_ROUNDS);
        const reset = await PasswordReset.findOneAndDelete({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
        // Raising tokenVersion ends every session that was open before
        const user = reset && await User.findByIdAndUpdate(reset.user, { $set: { password }, $inc: { tokenVersion: 1 } }, { returnDocument: "after" });
        if (!user) {
            return res.status(400).json({ error: "This link has expired or was already used. Ask for a new one." });
        }
        await PasswordReset.deleteMany({ user: user._id });
        sendPasswordChanged(user.email);
        setAuthCookie(res, user);
        res.json(user);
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

// One page of users with their name and picture. ?q= searches name and role, and for admins
// also email. Moderators can't search by email: that would let them guess the masked part.
userCtrl.allUsers = async (req, res) => {
    try {
        const isAdmin = req.role === "admin";
        const term = searchTerm(req.query.q);
        let filter = {};
        if (term) {
            const named = await Profile.find({ userName: term }).select("user").lean();
            filter = { $or: [{ _id: { $in: named.map((p) => p.user) } }, { role: term }, ...(isAdmin ? [{ email: term }] : [])] };
        }
        const { skip, limit } = paging(req.query);
        const [users, total] = await Promise.all([
            User.find(filter).sort({ createdAt: 1, _id: 1 }).skip(skip).limit(limit),
            User.countDocuments(filter),
        ]);
        const profiles = await Profile.find({ user: { $in: users.map((u) => u._id) } }).select("user userName file").lean();
        const byUser = new Map(profiles.map((p) => [String(p.user), { userName: p.userName, file: p.file }]));
        res.set("X-Total-Count", String(total));
        res.status(200).json(users.map((u) => ({
            ...u.toJSON(),
            email: isAdmin ? u.email : maskEmail(u.email),
            profile: byUser.get(String(u._id)) || null,
        })));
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
            PasswordReset.deleteMany({ user: user._id }),
            Bookmark.deleteMany({ $or: [{ user: user._id }, { post: { $in: posts.map((p) => p._id) } }] }),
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
