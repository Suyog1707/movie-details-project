import mongoose, { type InferSchemaType, type Model, Schema } from "mongoose";
import { snapshotFields } from "./snapshot";

/** A title the video server has. No limits means every season and episode is available. */
const schema = new Schema(
  {
    mediaType: { type: String, enum: ["movie", "tv"], required: true },
    mediaId: { type: Number, required: true },
    limits: {
      type: [{ _id: false, season: { type: Number, required: true }, lastEpisode: { type: Number } }],
      default: [],
    },
    ...snapshotFields,
  },
  { timestamps: true, versionKey: false },
);
schema.index({ mediaType: 1, mediaId: 1 }, { unique: true });
schema.index({ createdAt: -1 });

export type TitleFields = InferSchemaType<typeof schema>;
export const Title = (mongoose.models.Title as Model<TitleFields>) ?? mongoose.model("Title", schema);
