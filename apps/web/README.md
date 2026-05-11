# @tape/web

Next.js (App Router) front-end. Mirrors the design surfaces in `plan/design/project/`:

| Route | Surface |
|---|---|
| `/` | Landing — wordmark, hero, live tape, three pillars |
| `/marketplace` | Mobile shell · browse + trader profile |
| `/dashboard` | Mobile shell · trader dashboard (live earnings, buyers, tier pricing, privacy) |
| `/docs` | Desktop · SDK quickstart with live RunPanel |
| `/receipt` | Desktop · on-chain Arc tx breakdown |
| `/rl-demo` | Desktop · the RL lift comparison |

## Run

```bash
pnpm install
pnpm --filter @tape/web dev
# open http://localhost:3000
```

The site reads from the listener (`http://localhost:8000` by default) when
running. If the listener is down, every page falls back to the seeded design
data so demos never crash.

## Design tokens

`src/styles/globals.css` is a 1:1 port of `plan/design/project/styles.css`.
Don't restyle from scratch — extend the CSS variables instead.
