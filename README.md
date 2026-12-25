# CineVerse

A college project: browse movies and shows with TMDB data, play them in your own video
player, and watch together with friends.

## How it fits together

```
Browser ── pages, login, data ──> Website (Next.js, on Vercel) ──> TMDB
   │                                   │
   │                                   └── with a secret key ──┐
   │                                                           v
   ├── watch party ──> your Tailscale container ──> router ──> gateway ──> Postgres
   │                                                  └──────> party server x2 ──> Redis, Postgres
   └── video ────────> your player
```

Postgres and Redis are never reachable from the internet. The website asks the gateway,
which answers only callers with the secret key.

| Folder | What is in it |
| --- | --- |
| `src/app` | Pages and the website's API |
| `src/features`, `src/components` | The screens and their parts |
| `src/server` | Database, login, TMDB. Never reaches the browser |
| `src/shared` | Types and rules used by both the website and the party server |
| `realtime` | The party server |
| `gateway` | The door to the database for the website on Vercel |
| `drizzle` | The SQL that creates the tables, written by `npm run db:generate` |
| `deploy` | Docker setup for your own server |
| `tools` | Test player, fake TMDB and the load test |
| `docs` | The player's messages |

## Run it on your computer

You need Node 22 or newer and Docker. The test player also needs `ffmpeg`, once, to
make its test clip.

```bash
npm install
docker compose -f deploy/local.yaml up -d   # Postgres and Redis
cp .env.example .env.local                  # then fill in the first section
npm run db:setup
```

Then start these three, each in its own terminal:

```bash
npm run dev           # the website, http://localhost:3200
npm run realtime      # the party server
npm run mock:player   # the test player, until your own is ready
```

Every title has a Play button, which leaves the site for your player, so watching outside a party
is not kept in the history. It opens `/movie/{tmdbId}`,
`/tv/{tmdbId}/{season}/{episode}` or, for anime shows, `/anime/{anilistId}/{episode}` on
`NEXT_PUBLIC_PLAYER_ORIGIN`. Watch parties always use the first two.

To list titles under
**Ready to play**, put your username in `ADMIN_USERNAMES`, log in, and open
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
- Joining needs an account. Every room is listed on the Party page. A private one asks for its password.
- A host who presses Leave hands the room to someone else. The last person out closes it.

Your player should support the commands in [docs/player-commands.md](docs/player-commands.md).
Without them, parties still work, but viewers see the player reload.

## Put it online

Do the server first, because Vercel needs the database while it builds.

### 1. Make a database on your server

Your Postgres is shared with other projects, so CineVerse gets its own database and its own
user, which has no rights on the tables of the others. Replace `POSTGRES_CONTAINER` and the password. If your
Postgres admin is not called `postgres`, change `-U` too.

```bash
docker exec -it POSTGRES_CONTAINER psql -U postgres \
  -c "CREATE ROLE cineverse LOGIN PASSWORD 'a-long-password-of-letters-and-digits'" \
  -c "CREATE DATABASE cineverse OWNER cineverse" \
  -c "REVOKE CONNECT ON DATABASE cineverse FROM PUBLIC"
```

### 2. Fill in `.env.production`

Copy `.env.example` to `.env.production` on the server and fill in the `[server]` values. These
commands only show information. The first lists your container names, and the second shows
which networks a container is on:

```bash
docker ps --format '{{.Names}}\t{{.Image}}'
docker inspect CONTAINER --format '{{range $name, $_ := .NetworkSettings.Networks}}{{$name}} {{end}}'
```

### 3. Start CineVerse

```bash
docker compose --env-file .env.production -f deploy/compose.yaml up -d --build
docker compose --env-file .env.production -f deploy/compose.yaml ps
```

This creates the tables and starts the gateway, two party servers and the router. It changes
none of your other containers and opens no ports.

### 4. Open the door in your own Tailscale container

Every Tailscale command here runs **inside your container**. Never run `tailscale` directly on
the server: that one belongs to someone else.

First look at what your container already serves:

```bash
docker exec TAILSCALE_CONTAINER tailscale funnel status
```

Funnel can use ports 443, 8443 and 10000. Pick one that is not in that list. This adds
CineVerse on 8443 and leaves the rest as it is:

```bash
docker exec TAILSCALE_CONTAINER tailscale funnel --bg --https=8443 http://127.0.0.1:4280
```

It prints your address, for example `https://my-container.my-tailnet.ts.net:8443`.

- If your container gets its settings from a file (`TS_SERVE_CONFIG`), add the same entry to
  that file instead, because the file wins after a restart.
- After you restart the server or the Tailscale container, check with `ps` that the router runs. If
  not, or if you recreated the Tailscale container, run the command from step 3 again
  with `--force-recreate router` at the end. The router lives inside that container's network.
- Funnel has a bandwidth limit that Tailscale does not publish. It is fine for the database and
  the party messages. Do not send video through it.

### 5. Set up Vercel

Set the project's root directory to the root of this repo and add the `[site]` variables.
`DATABASE_GATEWAY_URL` and `NEXT_PUBLIC_REALTIME_URL` are both your Tailscale address. Do not
add `DATABASE_URL`. Pick a Vercel region close to your server, because every database question
travels between the two.

Now that you know the site's address, set `ALLOWED_ORIGINS` in `.env.production` to it, with no
slash at the end, and run step 3 again. Until then the party server refuses your site.

## Protection

| Against | What CineVerse does |
| --- | --- |
| SQL injection | Values always travel apart from the SQL text, and every input is checked for type and length first. The tests try real attack texts |
| Password guessing | 10 tries for an account from one address, every 15 minutes. One attacker elsewhere cannot lock the owner out. An attack from 20 or more addresses can, for up to 15 minutes |
| Floods of requests | A limit for each address, for each user, and for public data. After that, calls are refused, mostly without asking the database |
| Floods in parties | Limits on connections, messages and chat. Whoever floods is disconnected, and the party goes on |
| Huge requests | Bodies over 64 KB are refused while they are still arriving |
| Slow queries | Postgres stops them after a few seconds |
| A crash | Docker restarts the container, and viewers reconnect to the other copy |

No code can stop an attack that fills the whole internet connection. Vercel filters those for
the website. You can add stricter rules under **Firewall** in the Vercel project.

## Checks

```bash
npm run typecheck
npm run lint
npm test                # needs the local Postgres and Redis
npm run build
npm run test:e2e        # real browsers; needs Chrome and a build made with e2eSiteEnv from tests/e2e/env.ts
npm run load-test       # 2,000 people in 200 parties
```

The tests use their own databases: `cineverse_test`, `cineverse_e2e` and `cineverse_load`.

## What limits the number of viewers

Public pages are cached, and the party servers only pass on small messages. The video is
the heavy part: at 5 Mbps each, 1,000 viewers need about 5 Gbps from your video server.
For that many people, put the video behind a CDN.
