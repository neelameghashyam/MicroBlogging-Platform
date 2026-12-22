import mongoose from "mongoose";
import { findMedia, openMedia } from "../services/media.js";

const mediaCntrl = {};

// Streams a stored picture or video. Supports Range requests so videos can be scrubbed.
mediaCntrl.show = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id) || String(new mongoose.Types.ObjectId(id)) !== id) {
    return res.status(404).json({ error: "File not found" });
  }
  try {
    const file = await findMedia(new mongoose.Types.ObjectId(id));
    if (!file) return res.status(404).json({ error: "File not found" });

    const size = file.length;
    res.set({
      "Content-Type": file.metadata?.contentType || "application/octet-stream",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Accept-Ranges": "bytes",
      ETag: `"${id}"`,
    });
    if (req.headers["if-none-match"] === `"${id}"`) return res.status(304).end();

    let start = 0;
    let end = size - 1;
    const range = req.headers.range && req.headers.range.match(/^bytes=(\d*)-(\d*)$/);
    if (req.headers.range) {
      if (!range || (!range[1] && !range[2])) {
        return res.status(416).set("Content-Range", `bytes */${size}`).end();
      }
      if (range[1]) {
        start = Number(range[1]);
        if (range[2]) end = Math.min(Number(range[2]), size - 1);
      } else {
        start = Math.max(size - Number(range[2]), 0);
      }
      if (start > end || start >= size) {
        return res.status(416).set("Content-Range", `bytes */${size}`).end();
      }
      res.status(206).set("Content-Range", `bytes ${start}-${end}/${size}`);
    }
    res.set("Content-Length", String(end - start + 1));
    if (req.method === "HEAD" || size === 0) return res.end();

    openMedia(file._id, { start, end: end + 1 })
      .on("error", (err) => {
        console.error("Could not read media", id, err.message);
        if (!res.headersSent) res.status(500).json({ error: "Could not read the file" });
        else res.destroy(err);
      })
      .pipe(res);
  } catch (err) {
    res.status(500).json({ error: "Could not read the file" });
  }
};

export default mediaCntrl;
