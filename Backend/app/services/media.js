import mongoose from "mongoose";

// Uploaded pictures and videos are stored in MongoDB (GridFS bucket "media"),
// not on disk. Posts and profiles keep a path like /api/media/<id>/<name>.

const MB = 1024 * 1024;
export const MAX_IMAGE_SIZE = 5 * MB;
export const MAX_VIDEO_SIZE = 50 * MB;

const PATH_PATTERN = /^\/api\/media\/([a-f0-9]{24})(?:\/|$)/;

export class MediaError extends Error {}

const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "media" });

const startsWith = (buf, bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b);
const ascii = (buf, start, end) => buf.subarray(start, end).toString("latin1");

// Work out the type from the file's own bytes, not the name or what the browser claims
export const detectType = (buf) => {
  if (!buf || buf.length < 12) return null;
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg", kind: "image" };
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png", kind: "image" };
  if (ascii(buf, 0, 4) === "GIF8") return { mime: "image/gif", ext: "gif", kind: "image" };
  if (ascii(buf, 0, 4) === "RIFF" && ascii(buf, 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp", kind: "image" };
  if (ascii(buf, 4, 8) === "ftyp") {
    const brand = ascii(buf, 8, 12);
    if (brand === "avif" || brand === "avis") return { mime: "image/avif", ext: "avif", kind: "image" };
    if (brand === "qt  ") return { mime: "video/quicktime", ext: "mov", kind: "video" };
    return { mime: "video/mp4", ext: "mp4", kind: "video" };
  }
  if (startsWith(buf, [0x1a, 0x45, 0xdf, 0xa3])) return { mime: "video/webm", ext: "webm", kind: "video" };
  if (ascii(buf, 0, 4) === "OggS") return { mime: "video/ogg", ext: "ogv", kind: "video" };
  return null;
};

const baseName = (name) =>
  (name || "file")
    .replace(/\.[^.]*$/, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "file";

export const mediaPath = (id, filename) => `/api/media/${id}/${filename}`;

export const idFromPath = (path) => {
  const match = typeof path === "string" && path.match(PATH_PATTERN);
  return match ? new mongoose.Types.ObjectId(match[1]) : null;
};

// Checks and stores one file. kinds: which of "image" / "video" are allowed.
export const saveMedia = async ({ buffer, originalname }, { owner, kinds = ["image"] } = {}) => {
  const type = detectType(buffer);
  if (!type || !kinds.includes(type.kind)) {
    throw new MediaError(kinds.includes("video")
      ? "Please choose a JPG, PNG, GIF, WebP or AVIF picture, or an MP4, MOV, WebM or Ogg video"
      : "Please choose a JPG, PNG, GIF, WebP or AVIF picture");
  }
  const limit = type.kind === "video" ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;
  if (buffer.length > limit) {
    throw new MediaError(`${type.kind === "video" ? "Videos" : "Pictures"} can be up to ${limit / MB} MB`);
  }

  const filename = `${baseName(originalname)}.${type.ext}`;
  const id = new mongoose.Types.ObjectId();
  await new Promise((resolve, reject) => {
    const stream = bucket().openUploadStreamWithId(id, filename, {
      metadata: { contentType: type.mime, owner: owner ? String(owner) : undefined },
    });
    stream.once("error", reject).once("finish", resolve);
    stream.end(buffer);
  });
  return mediaPath(id, filename);
};

// Deletes the stored file behind a path. Paths from before the move to the database are ignored.
export const removeMedia = async (path) => {
  const id = idFromPath(path);
  if (!id) return;
  try {
    await bucket().delete(id);
  } catch (err) {
    if (!/not found/i.test(err.message)) console.error("Could not delete media", String(id), err.message);
  }
};

export const findMedia = async (id) => (await bucket().find({ _id: id }).limit(1).toArray())[0] || null;

export const openMedia = (id, options) => bucket().openDownloadStream(id, options);
