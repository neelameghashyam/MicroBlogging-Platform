import { model, Schema } from "mongoose";

const commentsSchema = new Schema({
    body: String,
    user: { type: Schema.Types.ObjectId }
}, { timestamps: true });

const postSchema = new Schema({
    title: String,
    user: { type: Schema.Types.ObjectId },
    body: String,
    keywords: String,
    file: String, // Path of the attached picture or video, /api/media/<id>/<name>
    comments: [commentsSchema],
    likes: [{ type: Schema.Types.ObjectId }]
}, { timestamps: true });

postSchema.index({ createdAt: -1 });
postSchema.index({ user: 1, createdAt: -1 });

const Post = model("Post", postSchema);

export default Post;
