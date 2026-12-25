import type { Redis } from "ioredis";
import type { ChatMessage, HostControl, PartyInfo, PartyMember, PlaybackState } from "@/shared/party";

const PREFIX = "cineverse:party";
const DEADLINES = `${PREFIX}:deadlines`;
const KEEP_SECONDS = 24 * 60 * 60;
const CHAT_KEEP = 100;

const keys = (code: string) => ({
  party: `${PREFIX}:{${code}}`,
  members: `${PREFIX}:{${code}}:members`,
  removed: `${PREFIX}:{${code}}:removed`,
  chat: `${PREFIX}:{${code}}:chat`,
});

// Each script runs as one step inside Redis, so two servers can never both act on old data.
// They all use the Redis clock, so every server agrees on the time.
const NOW = `local t = redis.call('TIME'); local now = t[1] * 1000 + math.floor(t[2] / 1000);`;

const CREATE = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end
${NOW}
redis.call('HSET', KEYS[1], 'info', ARGV[1], 'host', ARGV[2], 'paused', '1', 'position', '0', 'seq', '0',
  'season', ARGV[3], 'episode', ARGV[4], 'at', now)
redis.call('EXPIRE', KEYS[1], ARGV[5])
return 1`;

const JOIN = `
if redis.call('EXISTS', KEYS[1]) == 0 then return {'gone', ''} end
if redis.call('SISMEMBER', KEYS[3], ARGV[1]) == 1 then return {'removed', ''} end
${NOW}
local all = redis.call('HGETALL', KEYS[2])
local count, previous = 0, ''
for i = 1, #all, 2 do
  local member = cjson.decode(all[i + 1])
  if member.expires < now then redis.call('HDEL', KEYS[2], all[i])
  elseif all[i] == ARGV[1] then previous = member.socket
  else count = count + 1 end
end
if count >= tonumber(ARGV[4]) and redis.call('HGET', KEYS[1], 'host') ~= ARGV[1] then return {'full', ''} end
redis.call('HSET', KEYS[2], ARGV[1], cjson.encode({name = ARGV[2], socket = ARGV[3], expires = now + tonumber(ARGV[5])}))
for i = 1, 4 do redis.call('EXPIRE', KEYS[i], ARGV[6]) end
return {'ok', previous}`;

const BEAT = `
local raw = redis.call('HGET', KEYS[2], ARGV[1])
if not raw then return 0 end
local member = cjson.decode(raw)
if member.socket ~= ARGV[2] then return 0 end
${NOW}
member.expires = now + tonumber(ARGV[3])
redis.call('HSET', KEYS[2], ARGV[1], cjson.encode(member))
if redis.call('HGET', KEYS[1], 'host') == ARGV[1] then return 2 end
return 1`;

const LEAVE = `
local raw = redis.call('HGET', KEYS[2], ARGV[1])
if not raw or cjson.decode(raw).socket ~= ARGV[2] then return 0 end
redis.call('HDEL', KEYS[2], ARGV[1])
if redis.call('HGET', KEYS[1], 'host') == ARGV[1] then return 2 end
return 1`;

const CONTROL = `
if redis.call('HGET', KEYS[1], 'host') ~= ARGV[1] then return 0 end
${NOW}
redis.call('HSET', KEYS[1], 'paused', ARGV[2], 'position', ARGV[3], 'at', now)
if ARGV[4] ~= '' then redis.call('HSET', KEYS[1], 'season', ARGV[4], 'episode', ARGV[5]) end
redis.call('HINCRBY', KEYS[1], 'seq', 1)
return redis.call('HMGET', KEYS[1], 'paused', 'position', 'at', 'seq', 'season', 'episode')`;

const VIDEO = `
if redis.call('HGET', KEYS[1], 'host') ~= ARGV[1] then return 0 end
${NOW}
redis.call('HSET', KEYS[1], 'info', ARGV[2], 'season', ARGV[3], 'episode', ARGV[4], 'paused', '1', 'position', '0', 'at', now)
redis.call('HINCRBY', KEYS[1], 'seq', 1)
return redis.call('HMGET', KEYS[1], 'paused', 'position', 'at', 'seq', 'season', 'episode')`;

const PAUSE = `
if redis.call('HGET', KEYS[1], 'paused') ~= '0' then return 0 end
${NOW}
local position = tonumber(redis.call('HGET', KEYS[1], 'position')) + (now - tonumber(redis.call('HGET', KEYS[1], 'at'))) / 1000
redis.call('HSET', KEYS[1], 'paused', '1', 'position', string.format('%.3f', position), 'at', now)
redis.call('HINCRBY', KEYS[1], 'seq', 1)
return redis.call('HMGET', KEYS[1], 'paused', 'position', 'at', 'seq', 'season', 'episode')`;

const HANDOVER = `
if redis.call('HGET', KEYS[1], 'host') ~= ARGV[1] then return 'not-host' end
if redis.call('HEXISTS', KEYS[2], ARGV[2]) == 0 then return 'not-here' end
redis.call('HSET', KEYS[1], 'host', ARGV[2])
return 'ok'`;

const REMOVE = `
if redis.call('HGET', KEYS[1], 'host') ~= ARGV[1] then return {'not-host', ''} end
local raw = redis.call('HGET', KEYS[2], ARGV[2])
if not raw then return {'not-here', ''} end
redis.call('SADD', KEYS[3], ARGV[2])
redis.call('EXPIRE', KEYS[3], ARGV[3])
redis.call('HDEL', KEYS[2], ARGV[2])
return {'ok', cjson.decode(raw).socket}`;

const DUE = `
${NOW}
local due = redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', now, 'LIMIT', 0, 100)
if #due > 0 then redis.call('ZREM', KEYS[1], unpack(due)) end
return due`;

const SCHEDULE = `
${NOW}
redis.call('ZADD', KEYS[1], now + tonumber(ARGV[2]), ARGV[1])
return 1`;

type StateFields = (string | null)[];

function toState([paused, position, at, seq, season, episode]: StateFields): PlaybackState {
  return {
    paused: paused === "1",
    position: Number(position),
    at: Number(at),
    seq: Number(seq),
    ...(season && episode ? { season: Number(season), episode: Number(episode) } : {}),
  };
}

export type Deadline = "pause" | "end";

/** Everything the party servers share. No party data is kept in the memory of one server. */
export class PartyStore {
  constructor(private readonly redis: Redis) {}

  private run<T>(script: string, code: string, ...args: (string | number)[]) {
    const { party, members, removed, chat } = keys(code);
    return this.redis.eval(script, 4, party, members, removed, chat, ...args) as Promise<T>;
  }

  exists = async (code: string) => (await this.redis.exists(keys(code).party)) === 1;

  async create(info: PartyInfo, hostId: string, season?: number | null, episode?: number | null) {
    await this.run(CREATE, info.code, JSON.stringify(info), hostId, season ?? "", episode ?? "", KEEP_SECONDS);
  }

  async join(code: string, user: PartyMember, socketId: string, maxMembers: number, expiresMs: number) {
    const [result, previousSocket] = await this.run<["ok" | "gone" | "removed" | "full", string]>(
      JOIN, code, user.id, user.name, socketId, maxMembers, expiresMs, KEEP_SECONDS,
    );
    return { result, previousSocket };
  }

  /** Keeps a member alive. Tells whether the member is the host. */
  async beat(code: string, userId: string, socketId: string, expiresMs: number) {
    return (await this.run<number>(BEAT, code, userId, socketId, expiresMs)) === 2;
  }

  async leave(code: string, userId: string, socketId: string) {
    const result = await this.run<number>(LEAVE, code, userId, socketId);
    return { left: result > 0, wasHost: result === 2 };
  }

  /** Returns the new state, or null when the user is not the host. */
  async control(code: string, userId: string, input: HostControl) {
    const fields = await this.run<StateFields | 0>(
      CONTROL, code, userId, input.paused ? "1" : "0", input.position.toFixed(3), input.season ?? "", input.episode ?? "",
    );
    return fields === 0 ? null : toState(fields);
  }

  /** A new title, paused at its start. Returns null when the user is not the host. */
  async video(code: string, userId: string, info: PartyInfo, season: number | null, episode: number | null) {
    const fields = await this.run<StateFields | 0>(VIDEO, code, userId, JSON.stringify(info), season ?? "", episode ?? "");
    return fields === 0 ? null : toState(fields);
  }

  /** Pauses where the party is now. Returns null when it was paused already. */
  async pause(code: string) {
    const fields = await this.run<StateFields | 0>(PAUSE, code);
    return fields === 0 ? null : toState(fields);
  }

  handover = (code: string, from: string, to: string) =>
    this.run<"ok" | "not-host" | "not-here">(HANDOVER, code, from, to);

  async remove(code: string, hostId: string, userId: string) {
    const [result, socketId] = await this.run<["ok" | "not-host" | "not-here", string]>(
      REMOVE, code, hostId, userId, KEEP_SECONDS,
    );
    return { result, socketId };
  }

  async read(code: string) {
    const { party, chat } = keys(code);
    const [data, messages, members] = await Promise.all([
      this.redis.hgetall(party),
      this.redis.lrange(chat, 0, -1),
      this.members(code),
    ]);
    if (!data.info || !data.host) return null;
    return {
      info: JSON.parse(data.info) as PartyInfo,
      hostId: data.host,
      state: toState([data.paused, data.position, data.at, data.seq, data.season, data.episode] as StateFields),
      members,
      messages: messages.map((text) => JSON.parse(text) as ChatMessage),
    };
  }

  async info(code: string) {
    const [info, hostId, season, episode] = await this.redis.hmget(keys(code).party, "info", "host", "season", "episode");
    if (!info || !hostId) return null;
    return { info: JSON.parse(info) as PartyInfo, hostId, season: Number(season), episode: Number(episode) };
  }

  async members(code: string): Promise<PartyMember[]> {
    const [all, now] = await Promise.all([this.redis.hgetall(keys(code).members), this.now()]);
    return Object.entries(all)
      .map(([id, raw]) => ({ id, ...(JSON.parse(raw) as { name: string; expires: number }) }))
      .filter((member) => member.expires >= now)
      .map(({ id, name }) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async addMessage(code: string, message: ChatMessage) {
    const { chat } = keys(code);
    await this.redis.multi().rpush(chat, JSON.stringify(message)).ltrim(chat, -CHAT_KEEP, -1).expire(chat, KEEP_SECONDS).exec();
  }

  /** Counts one action. False means the user has to slow down. */
  async allow(action: string, userId: string, limit: number, seconds: number) {
    const key = `${PREFIX}:rate:${action}:${userId}`;
    const results = await this.redis.multi().set(key, 0, "EX", seconds, "NX").incr(key).exec();
    return Number(results?.[1]?.[1] ?? 0) <= limit;
  }

  async delete(code: string) {
    const { party, members, removed, chat } = keys(code);
    await Promise.all([this.redis.del(party, members, removed, chat), this.cancel(code, "pause"), this.cancel(code, "end")]);
  }

  async now() {
    const [seconds, micros] = await this.redis.time();
    return Number(seconds) * 1000 + Math.floor(Number(micros) / 1000);
  }

  schedule = (code: string, what: Deadline, inMs: number) =>
    this.redis.eval(SCHEDULE, 1, DEADLINES, `${what}:${code}`, inMs);

  cancel = (code: string, what: Deadline) => this.redis.zrem(DEADLINES, `${what}:${code}`);

  /** Takes the deadlines that have passed. Each one goes to a single server. */
  async due() {
    const items = (await this.redis.eval(DUE, 1, DEADLINES)) as string[];
    return items.map((item) => {
      const [what, code] = item.split(":") as [Deadline, string];
      return { what, code };
    });
  }
}
