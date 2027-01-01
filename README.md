# Lineup

What's on at the London venues I care about, in one calendar, so I can listen to who's playing and find artists I haven't heard of.

The site is at [alexslater1.github.io/lineup](https://alexslater1.github.io/lineup/). It's one long list, night by night from tonight, going as far ahead as the listings do. Buttons at the top jump to a month. A night runs until 6am, so a gig that starts at 00:30 is under the evening before. Venues with nothing found are listed below, with links to their own pages, and so are a few that the site can't collect gigs from.

![A list of gigs by night with one open in a panel on the right, showing its date, venue, genre and price above its artists, each with buttons to tick, cross or mark them as heard. Two more buttons mark the gig as interested or going](docs/open-gig.png)

Picking a gig opens it, with each artist's Spotify player or a link to search for them. Full songs need you to be logged in to Spotify in that browser, otherwise it plays short clips. Nothing loads from Spotify until you press Listen.

A job on GitHub saves the listings to a database every night, and the site reads them from there. They come from Ticketmaster's [Discovery API](https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/) for 38 venues, from [DICE](https://dice.fm/) for six, from [The List](https://list.co.uk/) for five, and from the venue's own site for another 30. DICE and The List gave permission for this project to read those venues once a day, and so did The Windmill and The Half Moon for their own sites, so please ask them before doing the same. Ticketmaster lacks many of the gigs at nine of its venues, such as KOKO and The 100 Club, so the job reads their own sites too and adds the ones that are missing. It leaves out tribute acts, club nights, DJ sets, comedy and repeats. If it's unclear, the gig is kept.

Five more venues are only links, though I can add their gigs by hand: The Elephant's Head and both Signature Brews, whose terms only allow personal use, and Radial and Apple Music Hall, which are new and had one event each when I looked. All the venues are in `collector/venues.ts`.

A venue's own site is read at most once a day, slowly, and only where its `robots.txt` allows it. These sites give the time doors open, and they often list everyone playing in the title or description, so some line-ups are worked out from those and can be wrong.

A gig from The List says so, with a link to its page there. It has only the date and artists, and each venue's page there holds no more than the next 12 events, talks and signings included.

The job also finds each artist's [Spotify](https://open.spotify.com/) page. It uses the link or track in the listing if there is one. Otherwise it searches once for the name, and uses the result only if exactly one artist in it has that name. Those are marked as guesses, because they could be someone else. It looks up 300 artists a night, those playing soonest first.

When I'm logged in, I can put a wrong or missing page right from the open gig, by pasting a link to the artist on Spotify or saying they aren't there. That counts at every gig they play. The nightly job never changes it, and I can undo it to go back to what the job found.

## Marking artists

I tick the artists I like, cross off the ones that aren't for me, and mark the rest as heard. A mark counts at every gig that artist plays. Pressing it again takes it off.

- A cross lasts six months, then the artist goes back to not judged yet.
- A gig is shaded once everyone playing is crossed off. It goes back to normal if someone new joins the bill or a cross runs out.
- Above the list, "Not judged yet" shows only the gigs with someone I haven't marked. A box hides the shaded ones.

## Marking gigs

I can also mark a gig as interested or going. The list shows which ones are marked, and they're never shaded or hidden because of crosses. When I'm logged in, I can also show only the interested ones or only the going ones.

These marks are private. The nightly job removes a gig once it has passed or is no longer listed, but the database keeps it if it's marked. Visitors can't see a kept gig or its line-up, as it being there would show that it's marked. An interested gig leaves the calendar once its night is over. One marked going is kept in a list of past gigs waiting for the diary, linked from the top of the calendar, until I say whether I went. A marked gig that disappears from its source before its night says that it's no longer listed.

If a listing is replaced by a new one, the gig keeps its mark. The job treats two listings as the same gig if they're at the same venue on the same night with an artist or the whole title in common, unless they start more than three hours apart, or four if only one of them gives the time doors open. If it can't tell, it keeps both.

## Adding gigs

Some gigs aren't in any of these listings. When I'm logged in, "Add a gig" above the list takes a venue, date and artists, with the time, price and ticket link if they're known. Everyone can see these gigs. I can edit or delete them from the open gig, and the nightly job leaves them alone. If one of them lists the same gig later, only mine is shown.

## Diary

The Diary link in the top bar lists the gigs I've been to, year by year with the latest first. Each has its line-up, venue and city, my rating out of 10 if I've given one, and a link to its page on [setlist.fm](https://www.setlist.fm/) if I have it. The older ones were brought in from an earlier project. setlist.fm gave permission to keep the line-ups that came from there. Anyone can read the diary.

When I'm logged in, I can add a past gig with its date, venue and artists, plus the city and a festival's name if there is one. It suggests venues and artists already in the diary or the calendar, but takes any name, and says when an artist would be new so that a misspelling stands out. Any gig in the diary can be edited or deleted, including the ones brought in. Editing one keeps its setlist.fm link.

Everyone on a line-up counts as seen unless I tick "Didn't see" next to them. They stay on the gig, listed apart, but don't count in the stats.

The same form takes a rating out of 10 and a note, and I can leave out either. Anyone can see the ratings. The notes are private: the database only gives them to me.

A gig never goes in by itself. Once one I marked as going has passed, I say "I went" or "I didn't go" in the list of past gigs, and can tick anyone I missed. Only its night, venue and artists are copied to the diary, and either answer takes the mark off, so the nightly job removes the listing. One I added by hand stays in the database, but no longer shows.

## Stats

The Stats link at the top of the diary shows how many gigs, artists and venues are in it, the artists I've seen most, the venues I've been to most, a bar for each year's gigs, and the 10 I rated highest. Support acts and festival sets count, apart from any I didn't see. It's worked out in the browser from the diary, so a correction there shows here too. Anyone can see it.

A venue spelled two ways counts once, but one that has changed its name counts as two.

![The Stats page for a made-up diary of nine gigs, with lists of the most-seen artists and most-visited venues above a bar for each year and the top-rated gigs](docs/stats.png)

## Export

When I'm logged in, "Export everything I've entered", below the diary, downloads one dated JSON file. It has my artist marks, including crosses that have run out, gig marks, chosen Spotify pages, gigs added by hand, and the diary with its ratings and notes. It's read fresh from the database, with names and dates as well as IDs. A marked gig has only its night, venue and artists.

## Log in

Anyone can look through the gigs and diary, and see my artist marks. Only I can log in to change them, add gigs or choose Spotify pages, with the link in the top bar, and there's no way to sign up. Logging out only affects the device it's done on.

## Run it yourself

It needs [Node.js](https://nodejs.org/) 24, the version in `.nvmrc`.

```
npm install    # once
npm run dev    # then open http://localhost:5173
```

The site also needs a database to read from. Set up the local one below, then copy `.env.example` to `.env` and fill in the two `VITE_` lines. `npx supabase status` shows the address (the API URL) and the publishable key.

| Command | What it does |
|---|---|
| `npm test` | Runs the tests with Vitest |
| `npm run listings` | Prints the gigs at every venue except those on DICE, and what was left out and why. Saves nothing |
| `npm run save:local` | Saves the same venues' gigs to the local database, and looks up artists on Spotify |
| `npm run import:gigs -- <bills.json> <gigography.csv>` | Adds the past gigs I'd saved in an earlier project to the diary at `DATABASE_URL` |
| `npm run lint` | Runs ESLint and checks formatting with Prettier |
| `npm run format` | Formats the code with Prettier |
| `npm run typecheck` | Checks the TypeScript types |
| `npm run build` | Checks types and builds the site into `dist/` |

Listings need a free [Ticketmaster API key](https://developer.ticketmaster.com/). Saving them also needs a [Spotify app](https://developer.spotify.com/dashboard)'s client ID and secret, which takes a Premium account. They go in `.env` too.

### Local database

Gigs, artists and marks are kept in a Postgres database on [Supabase](https://supabase.com/). You can run a copy with made-up gigs. It needs [Docker](https://docs.docker.com/get-started/get-docker/).

```
npx supabase start    # the first time downloads a few images
npm run db:migrate    # makes the tables
npm run db:seed       # adds made-up gigs, past ones included, and two logins
npx supabase stop     # when you're done
```

The site's login is `owner@example.com` and the daily job's is `lineup_job`, both with the password `password`. They only exist in the local database.

`npm run save:local` fills it with real gigs instead, and removes the made-up ones that aren't marked. `npm run db:seed` adds those again. Gigs you've added by hand stay.

`npm run import:gigs` can be run again safely. It never changes a gig that's already in the diary, and it leaves out any I've since deleted and says how many. `--restore-missing` adds those back. The two files aren't in this repo.

The tables are in `db/migrations/`. Anyone can read the listings, artist marks, chosen Spotify pages and the diary of past gigs. Only an account marked as the owner can mark artists or gigs, choose pages, add gigs by hand, change the diary, or read its notes. Only the daily job can change the listings it collects. It can't read or change the marks, chosen pages or diary, or change a gig added by hand. `db/access.test.ts` checks this with `npm test`, which doesn't need Docker.

## The nightly job

`.github/workflows/save-gigs.yml` runs `npm run save` every night. It needs the repository secrets `DATABASE_URL`, which is the address for the `lineup_job` login, `TICKETMASTER_API_KEY`, `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET`.

- A venue that can't be read keeps the gigs it had, even if only one of its two sources failed, and the job is marked as failed. After a week, the site says when that venue was last updated and links to its own page.
- If Spotify stops answering, the gigs are still saved. The artists left over wait for the next night, and the job is marked as failed.
- Only this job reads DICE. The database records each read of DICE, The List or a venue's own site before it starts, so running the job again won't read them twice in a day, even after a failure.
- GitHub turns off scheduled jobs in a public repo after 60 days without a commit. If the last one is at least 50 days old, the workflow adds an empty commit to keep the job running.

## Publishing

Every push to `main` that passes the checks is published to GitHub Pages by `.github/workflows/ci.yml`.
