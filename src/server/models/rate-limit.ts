import mongoose, { type InferSchemaType, type Model, Schema } from "mongoose";

const schema = new Schema(
  {
    _id: { type: String, required: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { versionKey: false },
);

type RateLimitFields = InferSchemaType<typeof schema>;
export const RateLimit =
  (mongoose.models.RateLimit as Model<RateLimitFields>) ?? mongoose.model("RateLimit", schema);
