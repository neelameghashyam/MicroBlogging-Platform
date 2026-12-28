import mongoose from "mongoose";
import Post from "../models/post-model.js";
import Bookmark from "../models/bookmark-model.js";
import Profile from "../models/profile-model.js";
import { validationResult } from "express-validator";
import { saveMedia, removeMedia, MediaError } from "../services/media.js";
import { escapeRegex, paging, searchTerm, serverError } from "../utils/http.js";

const POST_MEDIA = ["image", "video"];
const toObjectId = (id) => new mongoose.Types.ObjectId(id);

const postCntrl = {};

// Adds "saved" to each post: whether the logged-in user bookmarked it
const withSaved = async (posts, userID) => {
    const bookmarks = await Bookmark.find({ user: userID, post: { $in: posts.map((p) => p._id) } }).select("post").lean();
    const saved = new Set(bookmarks.map((b) => String(b.post)));
    return posts.map((p) => ({ ...p, saved: saved.has(String(p._id)) }));
};

// One page of posts, newest first (see utils/http.js paging).
// sort=popular orders by likes + comments.
const listPosts = async (match, { query, userID }) => {
    const page = paging(query);
    const sort = query.sort === "popular" ? { engagement: -1, createdAt: -1, _id: -1 } : { createdAt: -1, _id: -1 };
    const pipeline = [{ $match: match }];
    if (query.sort === "popular") {
        pipeline.push({ $addFields: { engagement: { $add: [{ $size: { $ifNull: ["$likes", []] } }, { $size: { $ifNull: ["$comments", []] } }] } } });
    }
    pipeline.push({ $sort: sort });
    pipeline.push({ $skip: page.skip }, { $limit: page.limit });
    pipeline.push({ $project: { engagement: 0 } });
    return withSaved(await Post.aggregate(pipeline), userID);
};

// Search text (title, body, keywords or author name) and topic filters for ?q= and ?topic=
const searchFilter = async ({ q, topic }) => {
    const and = [];
    const term = searchTerm(q);
    if (term) {
        const authors = await Profile.find({ userName: term }).select("user").lean();
        and.push({ $or: [{ title: term }, { body: term }, { keywords: term }, { user: { $in: authors.map((a) => a.user) } }] });
    }
    if (typeof topic === "string" && topic.trim()) {
        const name = escapeRegex(topic.trim().replace(/^#+/, "").slice(0, 100));
        and.push({ keywords: new RegExp(`(^|,)\\s*#*${name}\\s*(,|$)`, "i") });
    }
    return and.length ? { $and: and } : {};
};

// Create a new post
postCntrl.create = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { title, body, keywords } = req.body;
    let file;
    try {
        const post = new Post({ title, body, keywords, user: req.userID });

        // The attached picture or video is stored in the database
        if (req.file) {
            file = await saveMedia(req.file, { owner: req.userID, kinds: POST_MEDIA });
            post.file = file;
        }

        await post.save();
        res.status(201).json(post);
    } catch (err) {
        if (err instanceof MediaError) return res.status(400).json({ error: err.message });
        await removeMedia(file);
        serverError(res, err);
    }
};

// Edit a post
postCntrl.edit = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;

    let file;
    try {
        // Admins and moderators can edit any post, others only their own
        const post = req.role === "admin" || req.role === "moderator"
            ? await Post.findById(id)
            : await Post.findOne({ _id: id, user: req.userID });

        if (!post) {
            return res.status(404).json({ error: "Post not found or you are not authorized to edit it" });
        }

        const body = req.body;
        post.title = body.title;
        post.body = body.body;
        if (body.keywords !== undefined) post.keywords = body.keywords;

        // A new picture or video replaces the old one, which is then deleted
        const oldFile = post.file;
        if (req.file) {
            file = await saveMedia(req.file, { owner: req.userID, kinds: POST_MEDIA });
            post.file = file;
        }

        await post.save();
        if (file) await removeMedia(oldFile);
        res.status(200).json(post);
    } catch (err) {
        if (err instanceof MediaError) return res.status(400).json({ error: err.message });
        await removeMedia(file);
        serverError(res, err);
    }
};

// Delete a post
postCntrl.deletePost = async (req, res) => {
    const { id } = req.params;
    try {
        // Admins and moderators can delete any post, others only their own
        const post = req.role === "admin" || req.role === "moderator"
            ? await Post.findByIdAndDelete(id)
            : await Post.findOneAndDelete({ _id: id, user: req.userID });

        if (!post) {
            return res.status(404).json({ error: "Post not found" });
        }
        await Promise.all([removeMedia(post.file), Bookmark.deleteMany({ post: post._id })]);
        res.json(post);
    } catch (err) {
        serverError(res, err);
    }
};

// Like/Unlike a post. Each step is a single atomic update, so quick double clicks can't add two likes.
postCntrl.likes = async (req, res) => {
    const { id } = req.params;
    try {
        const liked = await Post.updateOne({ _id: id, likes: { $ne: req.userID } }, { $addToSet: { likes: req.userID } });
        if (liked.modifiedCount) return res.status(200).json("Liked successfully");
        const unliked = await Post.updateOne({ _id: id, likes: req.userID }, { $pull: { likes: req.userID } });
        if (unliked.modifiedCount) return res.status(200).json("Disliked successfully");
        res.status(404).json({ error: "Post not found" });
    } catch (err) {
        serverError(res, err);
    }
};

// All posts, one page at a time. Optional: ?q= search, ?topic= filter, ?sort=recent|popular
postCntrl.allPosts = async (req, res) => {
    try {
        res.status(200).json(await listPosts(await searchFilter(req.query), req));
    } catch (err) {
        serverError(res, err);
    }
};

// One post, for its own page
postCntrl.getPost = async (req, res) => {
    try {
        const post = await Post.findById(req.params.id).lean();
        if (!post) return res.status(404).json({ error: "Post not found" });
        res.status(200).json((await withSaved([post], req.userID))[0]);
    } catch (err) {
        serverError(res, err);
    }
};

// Save and unsave are safe to repeat
postCntrl.save = async (req, res) => {
    const bookmark = { user: req.userID, post: req.params.id };
    try {
        if (!(await Post.exists({ _id: bookmark.post }))) return res.status(404).json({ error: "Post not found" });
        await Bookmark.updateOne(bookmark, { $setOnInsert: bookmark }, { upsert: true });
        res.status(200).json({ saved: true });
    } catch (err) {
        if (err.code === 11000) return res.status(200).json({ saved: true }); // saved twice at the same moment
        serverError(res, err);
    }
};

postCntrl.unsave = async (req, res) => {
    try {
        await Bookmark.deleteOne({ user: req.userID, post: req.params.id });
        res.status(200).json({ saved: false });
    } catch (err) {
        serverError(res, err);
    }
};

// The logged-in user's own saved posts, last saved first
postCntrl.savedPosts = async (req, res) => {
    const { skip, limit } = paging(req.query);
    try {
        const posts = await Bookmark.aggregate([
            { $match: { user: toObjectId(req.userID) } },
            { $sort: { createdAt: -1, _id: -1 } },
            { $lookup: { from: Post.collection.name, localField: "post", foreignField: "_id", as: "post" } },
            { $unwind: "$post" },
            { $skip: skip },
            { $limit: limit },
            { $replaceRoot: { newRoot: "$post" } },
        ]);
        res.status(200).json(posts.map((p) => ({ ...p, saved: true })));
    } catch (err) {
        serverError(res, err);
    }
};

// Posts from the people the logged-in user follows, in one request
postCntrl.feed = async (req, res) => {
    try {
        const me = await Profile.findOne({ user: req.userID }).select("following").lean();
        const following = (me?.following || []).filter((id) => /^[a-f0-9]{24}$/i.test(id));
        if (!following.length) return res.status(200).json([]);
        res.status(200).json(await listPosts({ user: { $in: following.map((id) => toObjectId(id)) } }, req));
    } catch (err) {
        serverError(res, err);
    }
};

// Totals over all of the logged-in user's posts
postCntrl.stats = async (req, res) => {
    try {
        const [stats] = await Post.aggregate([
            { $match: { user: toObjectId(req.userID) } },
            { $group: { _id: null, posts: { $sum: 1 }, likes: { $sum: { $size: { $ifNull: ["$likes", []] } } }, comments: { $sum: { $size: { $ifNull: ["$comments", []] } } } } },
            { $project: { _id: 0 } },
        ]);
        res.status(200).json(stats || { posts: 0, likes: 0, comments: 0 });
    } catch (err) {
        serverError(res, err);
    }
};

// Most used keywords, counted once per post
postCntrl.topics = async (req, res) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    try {
        const topics = await Post.aggregate([
            { $match: { keywords: { $type: "string", $ne: "" } } },
            {
                $project: {
                    names: {
                        $setUnion: [{
                            $map: {
                                input: { $split: ["$keywords", ","] },
                                in: { $toLower: { $ltrim: { input: { $trim: { input: "$$this" } }, chars: "#" } } },
                            },
                        }],
                    },
                },
            },
            { $unwind: "$names" },
            { $match: { names: { $ne: "" } } },
            { $group: { _id: "$names", count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } },
            { $limit: limit },
            { $project: { _id: 0, name: "$_id", count: 1 } },
        ]);
        res.status(200).json(topics);
    } catch (err) {
        serverError(res, err);
    }
};

// Posts of one user, newest first. An empty list when they have none.
postCntrl.getPostsOfUser = async (req, res) => {
    try {
        res.status(200).json(await listPosts({ user: toObjectId(req.params.id) }, req));
    } catch (err) {
        serverError(res, err);
    }
};

// Add a comment to a post. Answers with the updated post, so the new comment can be shown.
postCntrl.comment = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    try {
        const post = await Post.findByIdAndUpdate(
            req.params.id,
            { $push: { comments: { body: req.body.body, user: req.userID } } },
            { returnDocument: "after" }
        );
        if (!post) {
            return res.status(404).json({ error: "Post not found" });
        }
        res.status(200).json(post);
    } catch (err) {
        serverError(res, err);
    }
};

// Delete a comment from a post
postCntrl.deleteComment = async (req, res) => {
    const { id } = req.params; // Comment ID
    const { postId } = req.body; // Post ID

    try {
        const post = await Post.findById(postId);
        if (!post) {
            return res.status(404).json({ error: "Post not found" });
        }
        const comment = post.comments.id(id);
        if (!comment) {
            return res.status(404).json({ error: "Comment not found" });
        }

        // Allow admin, moderator, or comment author to delete
        const isModerator = req.role === "admin" || req.role === "moderator";
        if (!isModerator && String(comment.user) !== req.userID) {
            return res.status(403).json({ error: "You can only delete your own comments" });
        }
        await Post.updateOne({ _id: postId }, { $pull: { comments: { _id: id } } });
        res.status(200).json({ message: "Comment removed successfully" });
    } catch (err) {
        serverError(res, err);
    }
};

export default postCntrl;
