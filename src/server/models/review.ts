import mongoose, { type InferSchemaType, type Model, Schema } from "mongoose";

const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    mediaType: { type: String, enum: ["movie", "tv"], required: true },
    mediaId: { type: Number, required: true },
    content: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);
schema.index({ mediaType: 1, mediaId: 1, user: 1 }, { unique: true });
schema.index({ mediaType: 1, mediaId: 1, createdAt: -1 });

export type ReviewFields = InferSchemaType<typeof schema>;
export const Review = (mongoose.models.Review as Model<ReviewFields>) ?? mongoose.model("Review", schema);
