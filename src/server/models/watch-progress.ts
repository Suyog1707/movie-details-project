import mongoose, { type InferSchemaType, type Model, Schema } from "mongoose";
import { snapshotFields } from "./snapshot";

/** Where a user stopped. One entry per title, holding the latest episode for shows. */
const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    mediaType: { type: String, enum: ["movie", "tv"], required: true },
    mediaId: { type: Number, required: true },
    season: { type: Number },
    episode: { type: Number },
    position: { type: Number, required: true },
    duration: { type: Number, required: true },
    finished: { type: Boolean, default: false },
    ...snapshotFields,
  },
  { timestamps: true, versionKey: false },
);
schema.index({ user: 1, mediaType: 1, mediaId: 1 }, { unique: true });
schema.index({ user: 1, updatedAt: -1 });

export type WatchProgressFields = InferSchemaType<typeof schema>;
export const WatchProgress =
  (mongoose.models.WatchProgress as Model<WatchProgressFields>) ?? mongoose.model("WatchProgress", schema);
