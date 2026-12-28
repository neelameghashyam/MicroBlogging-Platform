import { model, Schema } from "mongoose";

// A sign-up whose email address hasn't been confirmed yet. The account itself is only
// created when the emailed link is opened, so nobody can reserve someone else's address.
const pendingUserSchema = new Schema({
    email: { type: String, required: true, lowercase: true, trim: true },
    password: { type: String, required: true }, // bcrypt hash
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
}, { timestamps: true });

// MongoDB deletes expired sign-ups by itself
pendingUserSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
pendingUserSchema.index({ email: 1 });

const PendingUser = model("PendingUser", pendingUserSchema);

export default PendingUser;
