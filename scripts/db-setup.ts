/**
 * Prepares the database: fills in fields the old backend did not save, checks for
 * duplicates, and creates the indexes. Safe to run again.
 *
 *   npm run db:setup                         check, then create indexes
 *   npm run db:setup -- --remove-duplicates  also remove repeated watchlist entries
 */
import mongoose from "mongoose";
import { connectDb } from "@/server/db";
import { Favorite } from "@/server/models/favorite";
import { Party } from "@/server/models/party";
import { RateLimit } from "@/server/models/rate-limit";
import { Review } from "@/server/models/review";
import { Session } from "@/server/models/session";
import { Title } from "@/server/models/title";
import { User } from "@/server/models/user";
import { WatchProgress } from "@/server/models/watch-progress";

const removeDuplicates = process.argv.includes("--remove-duplicates");

await connectDb();
console.log(`Database: ${mongoose.connection.name}`);

const filled = await Favorite.updateMany({ mediaType: { $exists: false } }, { $set: { mediaType: "movie" } });
console.log(`Watchlist entries marked as movies: ${filled.modifiedCount}`);

const repeats = await Favorite.aggregate<{ ids: mongoose.Types.ObjectId[] }>([
  { $sort: { createdAt: 1 } },
  {
    $group: {
      _id: { user: "$user", mediaType: "$mediaType", mediaId: "$mediaId" },
      ids: { $push: "$_id" },
      count: { $sum: 1 },
    },
  },
  { $match: { count: { $gt: 1 } } },
]);
if (repeats.length > 0) {
  const extra = repeats.flatMap((group) => group.ids.slice(1));
  if (!removeDuplicates) {
    console.error(
      `Found ${extra.length} repeated watchlist entries. The first of each can be kept and the rest removed.\n` +
        "Run again with: npm run db:setup -- --remove-duplicates",
    );
    process.exit(1);
  }
  await Favorite.deleteMany({ _id: { $in: extra } });
  console.log(`Repeated watchlist entries removed: ${extra.length}`);
}

const models: Pick<typeof User, "createIndexes" | "collection">[] = [
  User,
  Session,
  RateLimit,
  Favorite,
  Review,
  Title,
  WatchProgress,
  Party,
];
for (const model of models) {
  await model.createIndexes();
  console.log(`Indexes ready: ${model.collection.name}`);
}
await mongoose.disconnect();
