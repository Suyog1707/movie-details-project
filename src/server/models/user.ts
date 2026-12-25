import mongoose, { type InferSchemaType, type Model, Schema } from "mongoose";

const schema = new Schema(
  {
    userName: { type: String, required: true, unique: true },
    displayName: { type: String, required: true },
    bio: { type: String, default: "" },
    passwordHash: { type: String, select: false },
    // Accounts made by the old backend. Both fields are removed at the next login.
    password: { type: String, select: false },
    salt: { type: String, select: false },
    refreshToken: { type: String, select: false },
  },
  { timestamps: true, versionKey: false },
);

export type UserFields = InferSchemaType<typeof schema>;
export const User = (mongoose.models.User as Model<UserFields>) ?? mongoose.model("User", schema);
