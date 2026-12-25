import mongoose, { type InferSchemaType, type Model, Schema } from "mongoose";

const schema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { versionKey: false },
);

type SessionFields = InferSchemaType<typeof schema>;
export const Session =
  (mongoose.models.Session as Model<SessionFields>) ?? mongoose.model("Session", schema);
