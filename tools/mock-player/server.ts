/**
 * A test player that follows docs/YourPlayer embed API.md, plus the commands in
 * docs/player-commands.md. Every title plays the same clip with a running clock.
 *
 * Start: npm run mock:player
 * GET /__mode?commands=off  acts like a player without command support, for testing the fallback
 */
import { execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";

const PORT = Number(process.env.MOCK_PLAYER_PORT ?? 4300);
const PARENTS = (process.env.ALLOWED_ORIGINS ?? "http://localhost:3200").split(",");
const FOLDER = fileURLToPath(new URL("./media/", import.meta.url));
const CLIP = `${FOLDER}clip.mp4`;

if (!existsSync(CLIP)) {
  console.log("Making the 10 minute test clip (needs ffmpeg, only once)...");
  mkdirSync(FOLDER, { recursive: true });
  const partial = `${FOLDER}partial.mp4`;
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "lavfi", "-i", "testsrc=size=640x360:rate=10:duration=600",
    "-f", "lavfi", "-i", "sine=frequency=220:duration=600",
    "-c:v", "libx264", "-preset", "ultrafast", "-crf", "32", "-g", "10", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "32k", "-af", "volume=0.05", "-movflags", "+faststart", partial,
  ]);
  renameSync(partial, CLIP);
}

let commands = true;

function page(label: string, options: { color: string; progress: number; autoplay: boolean }) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${label}</title>
<style>html,body{margin:0;height:100%;background:#000;color:#fff;font:600 16px system-ui}
video{display:block;width:100%;height:100%;accent-color:#${options.color}}
p{position:fixed;top:12px;left:16px;margin:0;padding:4px 10px;background:#000a;border-left:4px solid #${options.color}}</style>
<video controls playsinline preload="auto" src="/clip.mp4"></video><p>Test player: ${label}</p>
<script>
const video = document.querySelector("video");
const options = ${JSON.stringify(options)};
const parents = ${JSON.stringify(PARENTS)};
const commands = ${commands};
const send = (message) => window.parent.postMessage(JSON.stringify(message), "*");
for (const event of ["play", "pause", "timeupdate", "ended"]) {
  video.addEventListener(event, () =>
    send({ type: "PLAYER_EVENT", data: { event, timestamp: video.currentTime, duration: video.duration || 0 } }));
}
setInterval(() => send({ type: "MEDIA_DATA", data: "{}" }), 1000);
video.addEventListener("loadedmetadata", () => {
  if (options.progress) video.currentTime = options.progress;
  if (options.autoplay) video.play().catch(() => {});
  if (commands) send({ type: "PLAYER_READY", commands: true });
}, { once: true });
if (commands) window.addEventListener("message", ({ origin, source, data }) => {
  if (!parents.includes(origin) || source !== window.parent) return;
  let message;
  try { message = JSON.parse(data); } catch { return; }
  if (message?.type !== "PLAYER_COMMAND") return;
  if (message.command === "play") video.play().catch(() => {});
  if (message.command === "pause") video.pause();
  if (message.command === "seek" && Number.isFinite(message.time)) video.currentTime = Math.max(0, message.time);
  if (message.command === "setVolume" && message.volume >= 0 && message.volume <= 1) video.volume = message.volume;
  if (message.command === "setMuted") video.muted = message.muted === true;
});
</script></html>`;
}

function sendClip(range: string | undefined, response: ServerResponse) {
  const { size } = statSync(CLIP);
  const match = range?.match(/^bytes=(\d+)-(\d*)$/);
  const start = match ? Number(match[1]) : 0;
  const end = Math.min(match?.[2] ? Number(match[2]) : size - 1, size - 1);
  if (start > end) return response.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
  response.writeHead(match ? 206 : 200, {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Content-Length": end - start + 1,
    ...(match ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}),
  });
  createReadStream(CLIP, { start, end }).on("error", () => response.destroy()).pipe(response);
}

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  if (url.pathname === "/clip.mp4") return sendClip(request.headers.range, response);
  if (url.pathname === "/__mode") {
    commands = url.searchParams.get("commands") !== "off";
    return response.end(`commands ${commands ? "on" : "off"}`);
  }
  const match = url.pathname.match(/^\/(movie|tv|anime)\/([1-9]\d*)(?:\/([1-9]\d*))?(?:\/([1-9]\d*))?$/);
  if (!match) {
    response.writeHead(404, { "Content-Type": "text/html" });
    return response.end("<h1>This title is not available</h1>");
  }
  const [, kind, id, season = "1", episode = "1"] = match;
  const color = url.searchParams.get("color") ?? "";
  const progress = url.searchParams.get("progress") ?? "";
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
  response.end(
    page(kind === "tv" ? `tv ${id} S${season} E${episode}` : `${kind} ${id}`, {
      color: /^[0-9A-Fa-f]{6}$/.test(color) ? color : "E50914",
      progress: /^\d+$/.test(progress) ? Number(progress) : 0,
      autoplay: url.searchParams.get("autoplay") === "true",
    }),
  );
}).listen(PORT, () => console.log(`Test player on http://localhost:${PORT}`));
