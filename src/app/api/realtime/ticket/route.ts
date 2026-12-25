import { api } from "@/server/api";
import { requireUser } from "@/server/auth/session";
import { signTicket } from "@/server/realtime-ticket";

export const POST = api(async () => {
  const user = await requireUser();
  return { ticket: await signTicket({ id: user.id, name: user.displayName }) };
});
