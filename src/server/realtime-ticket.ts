import { jwtVerify, SignJWT } from "jose";
import { env } from "./env";

const AUDIENCE = "cineverse-party";
const key = () => new TextEncoder().encode(env("ticket").REALTIME_TICKET_SECRET);

/** The website and the party server are on different domains, so the login cookie cannot be
 *  shared. This ticket proves who the user is, and works for one minute. */
export const signTicket = (user: { id: string; name: string }) =>
  new SignJWT({ name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("60s")
    .sign(key());

export async function verifyTicket(ticket: string) {
  const { payload } = await jwtVerify(ticket, key(), { audience: AUDIENCE, algorithms: ["HS256"] });
  if (!payload.sub || typeof payload.name !== "string") throw new Error("Incomplete ticket");
  return { id: payload.sub, name: payload.name };
}
