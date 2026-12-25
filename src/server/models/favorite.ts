import mongoose, { type InferSchemaType, type Model, Schema } from "mongoose";
import { snapshotFields } from "./snapshot";

/** The watchlist. Named "favorites" because it keeps using the old collection. */
const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    mediaType: { type: String, enum: ["movie", "tv"], required: true, default: "movie" },
    mediaId: { type: Number, required: true },
    ...snapshotFields,
  },
  { timestamps: true, versionKey: false },
);
schema.index({ user: 1, mediaType: 1, mediaId: 1 }, { unique: true });
schema.index({ user: 1, createdAt: -1 });

export type FavoriteFields = InferSchemaType<typeof schema>;
export const Favorite =
  (mongoose.models.Favorite as Model<FavoriteFields>) ?? mongoose.model("Favorite", schema);
