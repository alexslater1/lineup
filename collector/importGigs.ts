// Brings the gigs saved by Soundcheck, an earlier project, into the diary at
// DATABASE_URL. It prints counts only, as the files are personal.
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import postgres from "postgres";
import {
  type Bill,
  countDifferentDates,
  csvDates,
  importPastGigs,
} from "./pastGigs.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { "restore-missing": { type: "boolean", default: false } },
});
const [billsPath, gigographyPath] = positionals;
if (!billsPath || !gigographyPath) {
  throw new Error("Give the paths to bills.json and gigography.csv");
}
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL isn't set");

const bills = JSON.parse(await readFile(billsPath, "utf8")) as Bill[];
const dates = csvDates(await readFile(gigographyPath, "utf8"));

const sql = postgres(databaseUrl, { max: 1 });
try {
  const { added, alreadyThere, missing } = await sql.begin((transaction) =>
    importPastGigs(
      (statement, parameters) => transaction.unsafe(statement, parameters),
      bills,
      values["restore-missing"],
    ),
  );
  console.log(`${added} gigs added, ${alreadyThere} already in the diary`);
  if (missing > 0) {
    console.log(
      `${missing} not added, as they look deleted. --restore-missing adds them`,
    );
  }
} finally {
  await sql.end();
}

const different = countDifferentDates(
  bills.map(({ date }) => date),
  dates,
);
console.log(`${different} dates are in only one of the two files`);
