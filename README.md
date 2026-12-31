# Lineup

What's on at the London venues I care about, in one calendar, so I can listen to who's playing and find artists I haven't heard of.

The site is at [alexslater1.github.io/lineup](https://alexslater1.github.io/lineup/). So far it only plays a few well-known artists, using Spotify's own player. Full songs need a Spotify login in the browser, otherwise it plays short clips.

Listings will come from Ticketmaster's [Discovery API](https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/) for 38 venues, and from [DICE](https://dice.fm/) for six more. DICE gave permission for this project to read those six once a day, so please ask them before doing the same. For now a command only prints what it finds, and what it leaves out: tribute acts, club nights, DJ sets, comedy and repeats. If it's unclear, the gig is kept. The venues are in `collector/venues.ts`.

## Run it yourself

It needs [Node.js](https://nodejs.org/) 24, the version in `.nvmrc`.

```
npm install    # once
npm run dev    # then open http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm test` | Runs the tests with Vitest |
| `npm run listings` | Prints each venue's gigs, and what was left out and why. DICE's answers are kept in `.cache/` and used again that day |
| `npm run lint` | Runs ESLint and checks formatting with Prettier |
| `npm run format` | Formats the code with Prettier |
| `npm run typecheck` | Checks the TypeScript types |
| `npm run build` | Checks types and builds the site into `dist/` |

Listings need a free [Ticketmaster API key](https://developer.ticketmaster.com/). Copy `.env.example` to `.env` and add it there.

Every push to `main` that passes the checks is published to GitHub Pages by `.github/workflows/ci.yml`.
