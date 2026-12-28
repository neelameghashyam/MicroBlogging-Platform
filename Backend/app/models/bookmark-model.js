import { model, Schema } from "mongoose";

// Kept apart from posts and profiles, which other people can read: what you save is private
const bookmarkSchema = new Schema({
    user: { type: Schema.Types.ObjectId, required: true },
    post: { type: Schema.Types.ObjectId, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

bookmarkSchema.index({ user: 1, post: 1 }, { unique: true });
bookmarkSchema.index({ user: 1, createdAt: -1 });
bookmarkSchema.index({ post: 1 });

const Bookmark = model("Bookmark", bookmarkSchema);

export default Bookmark;
