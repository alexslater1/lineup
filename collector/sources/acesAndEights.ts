import { type CheerioAPI, load } from "cheerio";
import { fetchPage } from "../fetchPage.ts";
import type { Listings } from "../gig.ts";
import { readSiteEvents, type SiteEvent } from "../siteGigs.ts";
import { paragraphsIn, supportIn } from "../support.ts";
import { eventsOn, type PageLayout } from "./venuePages.ts";

const LAYOUT: PageLayout = {
  venueName: "Aces and Eights",
  url: "https://www.acesandeightssaloonbar.com/events/",
  event: ".listings",
  title: ".acts",
  date: ".event-date",
  time: ".text",
  link: ".acts",
  price: ".price",
  notInTitle: / as part of independent venue week.*$| \+ [^+]+ DJs$/gi,
  notMusic: /\bcomedy\b|\bworks?[- ]in[- ]progress\b|\bWIPs?\b/i,
};

const COMEDY = /\b(?:comedy|comedian|stand-?up)\b/i;

/**
 * Most nights here are comedy, and often only the event's own page says so.
 * Those the title gives away aren't opened.
 */
export async function readAcesAndEights(): Promise<Listings> {
  const events = eventsFrom(load(await fetchPage(LAYOUT.url)));
  const checked: SiteEvent[] = [];
  for (const event of events) {
    checked.push(
      event.notAGig
        ? event
        : withDetails(event, await fetchPage(event.pageUrl)),
    );
  }
  return readSiteEvents(checked, LAYOUT.venueName);
}

export function eventsFrom(page: CheerioAPI): SiteEvent[] {
  page(".text br").replaceWith(" "); // or the time runs into the title
  return eventsOn(page, LAYOUT);
}

/** Adds what the event's own page says about it. */
export function withDetails(event: SiteEvent, html: string): SiteEvent {
  const paragraphs = paragraphsIn(load(html)(".eve-desc").html() ?? "");
  return {
    ...event,
    support: supportIn(paragraphs),
    notAGig: COMEDY.test(paragraphs.flat().join(" ")) ? "not music" : null,
  };
}
