# Player commands: one addition for your player

The embed API lets the player tell CineVerse what it is doing. For a smooth watch
party, CineVerse must also be able to tell the player what to do. This page
describes that addition.

Without it, watch parties still work. CineVerse then reloads the player at the
right position whenever the host pauses, plays or jumps, and viewers see that
reload.

## 1. The player says it is ready

When the video can be controlled, send this once, after every page load:

```js
window.parent.postMessage(JSON.stringify({ type: "PLAYER_READY", commands: true }), "*");
```

CineVerse sends no commands before it gets this message. Send it within 5 seconds
of loading. Until it arrives, CineVerse treats the player as one without commands.

## 2. CineVerse sends commands

Like every message in the embed API, a command is a JSON **string**.

| Command | Example |
| --- | --- |
| Play | `{"type":"PLAYER_COMMAND","command":"play"}` |
| Pause | `{"type":"PLAYER_COMMAND","command":"pause"}` |
| Jump to a time, in seconds | `{"type":"PLAYER_COMMAND","command":"seek","time":600}` |
| Volume, from 0 to 1 | `{"type":"PLAYER_COMMAND","command":"setVolume","volume":0.5}` |
| Mute or unmute | `{"type":"PLAYER_COMMAND","command":"setMuted","muted":true}` |

The watch party uses `play`, `pause` and `seek`. The other two are there for later.

## 3. Sample code

```js
const ALLOWED_SITES = ["https://cineverse.example.com", "http://localhost:3200"];

window.addEventListener("message", ({ origin, source, data }) => {
  // Only obey your own website.
  if (!ALLOWED_SITES.includes(origin) || source !== window.parent) return;

  let message;
  try {
    message = JSON.parse(data);
  } catch {
    return;
  }
  if (message?.type !== "PLAYER_COMMAND") return;

  switch (message.command) {
    case "play":
      video.play().catch(() => {});
      break;
    case "pause":
      video.pause();
      break;
    case "seek":
      if (Number.isFinite(message.time)) video.currentTime = Math.max(0, message.time);
      break;
    case "setVolume":
      if (message.volume >= 0 && message.volume <= 1) video.volume = message.volume;
      break;
    case "setMuted":
      video.muted = message.muted === true;
      break;
  }
});
```

## 4. Rules that keep the party in sync

- Keep sending the `play`, `pause`, `timeupdate` and `ended` events from the embed
  API, also when a command caused them.
- Send `timeupdate` at least once a second while playing. If a host's player is
  silent for 3 seconds, CineVerse assumes it is buffering and pauses the party.
- After a jump, send a `timeupdate` with the new time, also while paused.
- Do not send `pause` and `play` around a jump or while buffering. CineVerse would
  read that `pause` as the viewer pausing the video.
- `seek` must not start a paused video.

`tools/mock-player/server.ts` is a small working player that follows both documents.
