import { load } from "cheerio";
import { fetchPage } from "../fetchPage.ts";
import type { Listings } from "../gig.ts";
import { readSiteEvents } from "../siteGigs.ts";
import { timeIn } from "../siteText.ts";
import { paragraphsIn, supportIn } from "../support.ts";

// The markup differs with a site's settings, and for events that end another day
const START =
  "time.event-time-localized-start, time.event-time-localized, time.event-time-24hr-start, time.event-time-24hr";

// Brixton Jamm's labels. A tribute there can be labelled as a gig too
const NOT_GIGS: [label: string, reason: string][] = [
  ["tribute", "tribute act"],
  ["club", "club night"],
  ["day party", "club night"],
  ["quiz", "quiz, jam or open mic"],
  ["bingo", "quiz, jam or open mic"],
];

/**
 * Reads the events page of a Squarespace site. The JSON and calendar versions
 * would be easier, but robots.txt rules them out. `notMusic` is checked against
 * each description.
 */
export async function readSquarespace(
  url: string,
  venueName: string,
  notMusic?: RegExp,
): Promise<Listings> {
  return readEventsPage(await fetchPage(url), url, venueName, notMusic);
}

export function readEventsPage(
  html: string,
  url: string,
  venueName: string,
  notMusic?: RegExp,
): Listings {
  const page = load(html);
  const events = page("article.eventlist-event:not(.eventlist-event--past)")
    .toArray()
    .map((article) => {
      const event = page(article);
      const link = event.find("a.eventlist-title-link");
      const pageUrl = new URL(link.attr("href") ?? "", url);
      const description = event.find(
        ".eventlist-description, .eventlist-excerpt",
      );
      const ticketLink = description
        .find("a")
        .toArray()
        .find((a) => /\b(?:tickets?|rsvp)\b/i.test(page(a).text()));
      const labels = event
        .find(".eventlist-cats a")
        .toArray()
        .map((label) => page(label).text().trim().toLowerCase());
      return {
        id: pageUrl.pathname,
        title: link.text().trim(),
        day: event.find("time.event-date").first().attr("datetime") ?? null,
        doors: timeIn(event.find(START).first().text()),
        genres: [],
        price: "",
        status: "scheduled" as const,
        pageUrl: pageUrl.href,
        ticketUrl: page(ticketLink).attr("href")?.trim() ?? null,
        support: supportIn(paragraphsIn(description.html() ?? "")),
        notAGig:
          NOT_GIGS.find(([label]) => labels.includes(label))?.[1] ??
          (notMusic?.test(description.text()) ? "not music" : null),
      };
    });
  return readSiteEvents(events, venueName);
}
