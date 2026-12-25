import { api } from "@/server/api";
import { endSession } from "@/server/auth/session";

export const POST = api(async () => {
  await endSession();
});
