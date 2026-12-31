# Lineup

What's on at the London venues I care about, in one calendar, so I can listen to who's playing and find artists I haven't heard of.

The site is at [alexslater1.github.io/lineup](https://alexslater1.github.io/lineup/). So far it only plays a few well-known artists, using Spotify's own player. Full songs need a Spotify login in the browser, otherwise it plays short clips.

## Run it yourself

It needs [Node.js](https://nodejs.org/) 24, the version in `.nvmrc`.

```
npm install    # once
npm run dev    # then open http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm test` | Runs the tests with Vitest |
| `npm run lint` | Runs ESLint and checks formatting with Prettier |
| `npm run format` | Formats the code with Prettier |
| `npm run typecheck` | Checks the TypeScript types |
| `npm run build` | Checks types and builds the site into `dist/` |

Every push to `main` that passes the checks is published to GitHub Pages by `.github/workflows/ci.yml`.
