import { model, Schema } from "mongoose";

const profileSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  userName: { type: String, required: true },
  bio: String,
  // User ids as strings
  followers: { type: [String], default: [] },
  following: { type: [String], default: [] },
  file: String
}, { timestamps: true });

const Profile = model("Profile", profileSchema);

export default Profile;
