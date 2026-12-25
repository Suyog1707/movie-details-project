import mongoose, { type InferSchemaType, type Model, Schema } from "mongoose";

const DAY_SECONDS = 24 * 60 * 60;

/** The lasting record of a party. What happens inside it lives in Redis. */
const schema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    host: { type: Schema.Types.ObjectId, ref: "User", required: true },
    hostName: { type: String, required: true },
    isPublic: { type: Boolean, required: true },
    mediaType: { type: String, enum: ["movie", "tv"], required: true },
    mediaId: { type: Number, required: true },
    season: { type: Number },
    episode: { type: Number },
    title: { type: String, required: true },
    backdrop: { type: String },
    seasons: {
      type: [{ _id: false, number: Number, name: String, episodeCount: Number }],
      default: [],
    },
    limits: { type: [{ _id: false, season: Number, lastEpisode: Number }], default: [] },
    memberCount: { type: Number, default: 0 },
    // Ended parties are deleted, and forgotten ones expire after a day.
    activeAt: { type: Date, required: true, expires: DAY_SECONDS },
  },
  { versionKey: false },
);
schema.index({ isPublic: 1, activeAt: -1 });

export type PartyFields = InferSchemaType<typeof schema>;
export const Party = (mongoose.models.Party as Model<PartyFields>) ?? mongoose.model("Party", schema);
