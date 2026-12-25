import { User } from "../models/user";
import { ApiError } from "../api-error";
import { hashPassword, verifyLegacyPassword, verifyPassword } from "./password";

// Checked when the username is unknown, so both cases take the same time.
const dummyHash = hashPassword("no-such-account");

const isDuplicate = (error: unknown) => (error as { code?: number })?.code === 11000;

export async function registerAccount(input: {
  userName: string;
  displayName: string;
  password: string;
}) {
  const taken = () => new ApiError(409, "That username is taken.", { userName: "Username is taken" });
  if (await User.exists({ userName: input.userName })) throw taken();
  try {
    const user = await User.create({
      userName: input.userName,
      displayName: input.displayName,
      passwordHash: await hashPassword(input.password),
    });
    return user._id;
  } catch (error) {
    throw isDuplicate(error) ? taken() : error;
  }
}

/** Returns the user id when the password is right, and upgrades old password hashes. */
export async function checkCredentials(userName: string, password: string) {
  const user = await User.findOne({ userName }).select("+passwordHash +password +salt").lean();
  if (!user) {
    await verifyPassword(password, await dummyHash);
    return null;
  }
  if (user.passwordHash) {
    return (await verifyPassword(password, user.passwordHash)) ? user._id : null;
  }
  if (!user.password || !user.salt) return null;
  if (!(await verifyLegacyPassword(password, user.salt, user.password))) return null;
  await setPassword(user._id, password);
  return user._id;
}

export async function setPassword(userId: unknown, password: string) {
  await User.updateOne(
    { _id: userId },
    {
      $set: { passwordHash: await hashPassword(password) },
      $unset: { password: 1, salt: 1, refreshToken: 1 },
    },
  );
}
