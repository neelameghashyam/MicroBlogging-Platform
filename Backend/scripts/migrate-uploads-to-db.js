// Moves pictures and videos that posts and profiles still load from the uploads/ folder
// into MongoDB, and points those posts and profiles at the stored copy.
// Safe to run more than once. Files on disk are left alone.
//
//   npm run migrate:media            copy files and update the database
//   npm run migrate:media -- --dry   only list what would happen

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import { saveMedia } from "../app/services/media.js";

import env from "../config/env.js";

const DB_URL = env.mongoUrl;
const uploadsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "uploads");
const dryRun = process.argv.includes("--dry");

await mongoose.connect(DB_URL);
const db = mongoose.connection.db;
let moved = 0;
let failed = 0;

for (const { collection, label, kinds } of [
  { collection: "posts", label: (doc) => `post "${doc.title}"`, kinds: ["image", "video"] },
  { collection: "profiles", label: (doc) => `profile of ${doc.userName}`, kinds: ["image"] },
]) {
  const docs = await db.collection(collection).find({ file: /^\/uploads\// }).toArray();
  for (const doc of docs) {
    const name = decodeURIComponent(doc.file.slice("/uploads/".length));
    const filePath = path.join(uploadsDir, path.basename(name));
    try {
      const buffer = await fs.readFile(filePath);
      if (dryRun) {
        console.log(`would move ${doc.file} (${label(doc)})`);
        continue;
      }
      // The date prefix the old upload code added is dropped from the stored name
      const stored = await saveMedia({ buffer, originalname: name.replace(/^\d+-/, "") }, { owner: doc.user, kinds });
      // Change only the file field, so updatedAt and the rest stay as they were
      await db.collection(collection).updateOne({ _id: doc._id }, { $set: { file: stored } });
      console.log(`moved ${doc.file} -> ${stored} (${label(doc)})`);
      moved += 1;
    } catch (err) {
      console.error(`could not move ${doc.file} (${label(doc)}): ${err.code === "ENOENT" ? "file not found" : err.message}`);
      failed += 1;
    }
  }
}

console.log(dryRun ? "Dry run, nothing changed." : `Done: ${moved} moved, ${failed} failed.`);
await mongoose.disconnect();
process.exitCode = failed ? 1 : 0;
