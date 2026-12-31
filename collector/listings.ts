// Prints what each venue has listed, and what was left out. Saves nothing.
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { londonTime } from "../src/lib/dates.ts";
import type { Gig, Listings } from "./gig.ts";
import * as dice from "./sources/dice.ts";
import * as ticketmaster from "./sources/ticketmaster.ts";
import { type DiceVenue, type Venue, VENUES } from "./venues.ts";

const DICE_FOLDER = ".cache/dice";

const apiKey = process.env.TICKETMASTER_API_KEY;
if (!apiKey) throw new Error("TICKETMASTER_API_KEY isn't set");

const results = await Promise.allSettled(VENUES.map(readVenue));

let gigCount = 0;
let leftOutCount = 0;
results.forEach((result, i) => {
  console.log(`\n${VENUES[i].name}`);
  if (result.status === "rejected") {
    console.log(`  Couldn't be read: ${result.reason}`);
    process.exitCode = 1;
    return;
  }
  printListings(result.value);
  gigCount += result.value.gigs.length;
  leftOutCount += result.value.leftOut.length;
});
console.log(`\n${gigCount} gigs, ${leftOutCount} listings left out`);

async function readVenue(venue: Venue): Promise<Listings> {
  if ("diceName" in venue) {
    return dice.readEvents(await diceEvents(venue), venue.diceName);
  }
  return ticketmaster.readEvents(
    await ticketmaster.fetchEvents(venue.ticketmasterIds, apiKey!),
  );
}

/** DICE agreed to one read a day, so later runs that day use a saved copy. */
async function diceEvents(venue: DiceVenue): Promise<dice.DiceEvent[]> {
  const { day } = londonTime(new Date());
  const file = `${DICE_FOLDER}/${venue.id}-${day}.json`;
  if (existsSync(file)) {
    return JSON.parse(await readFile(file, "utf8")) as dice.DiceEvent[];
  }
  const events = await dice.fetchEvents(venue.listingsUrl);
  await mkdir(DICE_FOLDER, { recursive: true });
  await writeFile(file, JSON.stringify(events));
  return events;
}

function printListings({ gigs, leftOut }: Listings): void {
  for (const gig of gigs) {
    const bill = gig.artists.map(({ name }) => name).join(", ");
    const note = gig.status === "scheduled" ? "" : ` (${gig.status})`;
    console.log(
      `  ${gig.night}  ${bill} [${gig.genre ?? "no genre"}, ${priceOf(gig)}]${note}`,
    );
  }
  for (const { night, title, reason } of leftOut) {
    console.log(`  Left out, ${reason}: ${night ?? "no date"}  ${title}`);
  }
}

function priceOf({ priceFrom, priceTo }: Gig): string {
  if (priceFrom === null || priceTo === null) return "no price";
  const pounds = (pence: number) =>
    pence === 0 ? "free" : `£${(pence / 100).toFixed(2)}`;
  if (priceFrom === priceTo) return pounds(priceFrom);
  return `${pounds(priceFrom)} to ${pounds(priceTo)}`;
}
