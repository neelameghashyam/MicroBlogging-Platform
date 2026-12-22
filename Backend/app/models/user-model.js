import { model, Schema } from "mongoose";

export const ROLES = ["admin", "moderator", "user"];

const userSchema = new Schema({
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ROLES, default: "user" },
    // Raised when the password changes, which ends every existing session
    tokenVersion: { type: Number, default: 0 },
}, {
    timestamps: true,
    // Never send secrets to the client
    toJSON: {
        transform: (doc, ret) => {
            delete ret.password;
            delete ret.tokenVersion;
            delete ret.resettoken;
            delete ret.resetTokenExpiration;
            return ret;
        }
    }
});

const User = model("User", userSchema);

export default User;
