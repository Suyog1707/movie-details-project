import { api } from "@/server/api";
import { requireWriter } from "@/server/auth/session";
import { signTicket } from "@/server/realtime-ticket";

export const POST = api(async () => {
  const user = await requireWriter();
  return { ticket: await signTicket({ id: user.id, name: user.displayName }) };
});
