# CineVerse

A college project: browse movies and shows with TMDB data, play the ones your own
video server has, and watch them together with friends.

## How it fits together

```
Browser ── pages, login, data ──> Website (Next.js, on Vercel) ──> MongoDB, TMDB
   ├───── watch party ──────────> Party server, 2 copies ────────> Redis, MongoDB
   └───── video ────────────────> Your player
```

| Folder | What is in it |
| --- | --- |
| `src/app` | Pages and the website's API |
| `src/features`, `src/components` | The screens and their parts |
| `src/server` | Database, login, TMDB. Never reaches the browser |
| `src/shared` | Types and rules used by both the website and the party server |
| `realtime` | The party server |
| `deploy` | Docker setup for your own server |
| `tools` | Test player, fake TMDB and the load test |
| `docs` | The player's messages |

## Run it on your computer

You need Node 22 or newer and Docker. The test player also needs `ffmpeg`, once, to
make its test clip.

```bash
npm install
docker compose -f deploy/local.yaml up -d   # MongoDB and Redis
cp .env.example .env.local                  # then fill in the first section
npm run db:setup
```

Then start these three, each in its own terminal:

```bash
npm run dev           # the website, http://localhost:3200
npm run realtime      # the party server
npm run mock:player   # the test player, until your own is ready
```

To make titles playable, put your username in `ADMIN_USERNAMES`, log in, and open
**Manage titles** in the account menu. Add one title per line:

```
movie 603
tv 1399 1, 2:5
```

The second line means: show 1399, all of season 1, and season 2 up to episode 5.
Without anything after the ID, the whole show counts as available.

## Watch party rules

- Only the host can play, pause, jump or change the episode for everyone. The server
  checks this, not only the page.
- A member can pause their own video. When they play again, they land where the host is.
- If the host disconnects, the party pauses after 10 seconds and ends 10 minutes later.
- Joining needs an account. A party is private unless the host makes it public.

Your player should support the commands in [docs/player-commands.md](docs/player-commands.md).
Without them, parties still work, but viewers see the player reload.

## Put it online

**1. Database.** Use a MongoDB that both Vercel and your server can reach. Run
`npm run db:setup` once against it. It adds the indexes and is safe to run again.

**2. Party server, on your own machine.** Point a domain at the machine, copy
`.env.example` to `.env.production`, fill in the `[realtime]` values and add
`REALTIME_DOMAIN=party.example.com`. Then:

```bash
docker compose --env-file .env.production -f deploy/compose.yaml up -d --build
```

This starts two copies, Redis and Caddy, which takes care of HTTPS on ports 80 and 443.
If something else already uses those ports, leave Caddy out and point your existing web
server at the party server. Set `REALTIME_COPIES` to run more copies.

**3. Website, on Vercel.** Set the project's root directory to the root of this repo, and
add the `[site]` variables from `.env.example` in the project settings.
`REALTIME_TICKET_SECRET` must be the same in both places.

The website runs on HTTPS, so the party server and the player need HTTPS too.

## Checks

```bash
npm run typecheck
npm run lint
npm test                # needs the local MongoDB and Redis
npm run build
npm run test:e2e        # two real browsers; needs Chrome and a build made with the values in tests/e2e/env.ts
npm run load-test       # 2,000 people in 200 parties
```

The tests use their own databases: `cineverse_test`, `cineverse_e2e` and `cineverse_load`.

## What limits the number of viewers

Public pages are cached, and the party servers only pass on small messages. The video is
the heavy part: at 5 Mbps each, 1,000 viewers need about 5 Gbps from your video server.
For that many people, put the video behind a CDN.
