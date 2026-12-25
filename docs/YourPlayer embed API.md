# YourPlayer embed API

25 Dec 2026 · @Suyog

YourPlayer serves a video player at a predictable URL. A site puts that URL in an iframe, sets options in the query string, and receives playback updates as browser messages. No SDK or API key is needed.

Replace two placeholders before publishing: `YourPlayer` (the product name) and `player.example.com` (the domain).

## Quick start

```html
<div style="aspect-ratio: 16 / 9; max-width: 960px">
  <iframe
    id="player"
    src="https://player.example.com/movie/1001"
    title="Video player"
    style="width: 100%; height: 100%; border: 0"
    allow="autoplay *; fullscreen *; encrypted-media *"
    allowfullscreen
  ></iframe>
</div>
```

The player fills its container, so size the wrapper rather than the iframe. The ID `1001` is a sample; use one from your own library.

## Endpoints

| Content | Path | ID source |
| --- | --- | --- |
| Film | `/movie/{tmdbId}` | TMDB |
| Series episode | `/tv/{tmdbId}/{season}/{episode}` | TMDB |
| Anime episode | `/anime/{anilistId}/{episode}` | AniList |

All three are `GET` requests that return an HTML page. Season and episode numbers start at 1, and 1 is assumed when either is left out: `/tv/2002` opens the same page as `/tv/2002/1/1`.

## Options

Add options as query parameters. Every option can be omitted.

### Any content

| Name | Value | Default | Effect |
| --- | --- | --- | --- |
| `color` | Six hex digits, no `#` | Red | Sets the highlight colour of the controls |
| `progress` | Whole seconds | `0` | Opens the video at that position |
| `autoplay` | `true` | Off | Tries to play, with audio, once the video is ready |

### Series and anime only

| Name | Value | Default | Effect |
| --- | --- | --- | --- |
| `nextEpisode` | `true` | Off | Shows a button that skips to the following episode, if there is one |
| `episodeSelector` | `true` | Off | Shows a button that opens the episode list |
| `autoplayNextEpisode` | `true` | Off | Rolls into the following episode at the end |

### Sample URLs

| Goal | URL |
| --- | --- |
| Resume a film at 10 minutes with blue controls | `/movie/1001?progress=600&color=2563EB` |
| Binge a series from season 2 | `/tv/2002/2/1?autoplayNextEpisode=true&nextEpisode=true` |
| Let viewers browse anime episodes | `/anime/3003/5?episodeSelector=true` |

## Playback events

The player reports to the embedding page through `window.parent.postMessage`. Each message is a JSON string, so parse it before use.

### PLAYER\_EVENT

Sent when playback state changes, and repeatedly while the video runs.

```json
{
  "type": "PLAYER_EVENT",
  "event": "timeupdate",
  "currentTime": 184.2,
  "duration": 5400
}
```

`event` is one of `play`, `pause`, `timeupdate` or `ended`. Both times are in seconds.

### MEDIA\_DATA

Sent roughly every second with the viewing history the player holds in that browser. `data` is itself a JSON string and needs a second parse.

```json
{ "type": "MEDIA_DATA", "data": "{}" }
```

### Saving and restoring a position

```js
const PLAYER_ORIGIN = "https://player.example.com";
const frame = document.getElementById("player");
const key = "position:movie:1001";

const saved = Math.floor(Number(localStorage.getItem(key)) || 0);
if (saved > 0) {
  frame.src = `${PLAYER_ORIGIN}/movie/1001?progress=${saved}`;
}

window.addEventListener("message", ({ origin, source, data }) => {
  if (origin !== PLAYER_ORIGIN || source !== frame.contentWindow) return;

  let message;
  try {
    message = JSON.parse(data);
  } catch {
    return;
  }

  if (message?.type !== "PLAYER_EVENT") return;
  if (message.event === "timeupdate") localStorage.setItem(key, message.currentTime);
  if (message.event === "ended") localStorage.removeItem(key);
});
```

Keep the origin check. Without it, any other frame or window could send your page false progress data.

## Autoplay troubleshooting

Browsers restrict video that starts with audio. If the browser says no, YourPlayer stays paused and waits for a click; it does not mute itself to get around the block.

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Never autoplays | `autoplay=true` is missing from the URL | Add the parameter |
| Fails on a first visit, works later | The visitor has not interacted with your page yet | Load the iframe after a click, such as a Watch button |
| Fails even after a click | The iframe has no autoplay permission, or a redirect changed the domain | Use `autoplay *` in `allow`, or name the final origin exactly |

## Server checklist

This section is for building the service. Remove it before publishing the docs.

- [ ] Serve the three endpoints and fill in season and episode when they are missing.
- [ ] Validate every parameter: `color` against `^[0-9A-Fa-f]{6}$`, `progress` as a non-negative integer, and IDs as positive integers.
- [ ] Ignore unknown parameters so that old embeds survive new releases.
- [ ] Allow framing: leave out `X-Frame-Options`, and use the CSP `frame-ancestors` directive to limit who can embed.
- [ ] Choose one canonical domain, with or without `www`, so that origin checks stay reliable.
- [ ] Return a readable error page with a 404 status when a title is not available.
- [ ] Send both message types in the shapes shown above.
- [ ] Map TMDB and AniList IDs to video files that you own or have licensed. Those services supply metadata, not video or streaming rights.
