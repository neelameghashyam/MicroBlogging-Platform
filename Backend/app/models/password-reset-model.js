import { model, Schema } from "mongoose";

// A "forgot password" link that hasn't been used yet
const passwordResetSchema = new Schema({
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
}, { timestamps: true });

// MongoDB deletes expired links by itself
passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const PasswordReset = model("PasswordReset", passwordResetSchema);

export default PasswordReset;
