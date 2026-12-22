import multer from "multer";
import { MAX_VIDEO_SIZE } from "../services/media.js";

// Keep uploads in memory: the controllers check them and store them in MongoDB
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_VIDEO_SIZE, files: 1 },
});

// Turns upload problems (too big, wrong field) into a 400 with a readable message
export const uploadErrors = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        const error = err.code === "LIMIT_FILE_SIZE"
            ? `Files can be up to ${MAX_VIDEO_SIZE / (1024 * 1024)} MB`
            : "Please attach one file in the \"file\" field";
        return res.status(400).json({ error });
    }
    next(err);
};

export default upload;
