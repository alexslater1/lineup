import { type CheerioAPI, load } from "cheerio";
import { fetchPage } from "../fetchPage.ts";
import type { Listings } from "../gig.ts";
import { isClubHours, readSiteEvents, type SiteEvent } from "../siteGigs.ts";
import { dayIn, timeIn } from "../siteText.ts";
import { actsInSupport } from "../support.ts";

/** Where things are on a venue's page, as selectors within each event. */
export interface PageLayout {
  venueName: string;
  url: string;
  event: string;
  title: string;
  date: string;
  time?: string; // when it isn't with the date
  link?: string; // to the event's own page
  tickets?: string;
  price?: string;
  genres?: string;
  acts?: string; // each act the page names apart from the title
  support?: string; // a line with the support acts
  label?: string; // says whether it's a gig
  clubNight?: string; // only in a club night's listing
  ignore?: string;
  notInTitle?: RegExp;
  notMusic?: RegExp;
  nextPage?: (page: CheerioAPI) => string | undefined;
}

export const LEXINGTON: PageLayout = {
  venueName: "The Lexington",
  url: "https://www.thelexington.co.uk/events.php",
  event: ".event-card",
  title: ".event-title",
  date: ".event-date",
  link: ".event-title a",
  tickets: ".pill-filled",
  label: ".event-label",
};

export const WAITING_ROOM: PageLayout = {
  venueName: "The Waiting Room",
  url: "https://thewaitingroomn16.com/",
  event: ".grid-item",
  title: ".event_title",
  date: ".date_time",
  tickets: ".ticket_link",
  label: ".latenight_gig",
};

export const DUBLIN_CASTLE: PageLayout = {
  venueName: "The Dublin Castle",
  url: "https://thedublincastle.com/",
  event: ".listing_block1, .listing_block2",
  title: ".listing_title",
  date: ".listing_date",
  time: ".listing_price",
  tickets: ".listing_title a",
  price: ".listing_price",
  // The DJs between bands
  notInTitle: /\s\+ (?:DJs?(?: [^+]+)?|[^+]+ DJs?)(?=\s\+|$)/gi,
};

// Village Underground's site is built the same way
export const EARTH: PageLayout = {
  venueName: "EartH",
  url: "https://earthackney.co.uk/events/",
  event: ".list--events__item",
  title: ".list--events__item__title",
  date: "time[itemprop=startDate]",
  time: "time.time",
  link: ".list--events__item__link a",
  genres: ".listed-in",
};

export const VILLAGE_UNDERGROUND: PageLayout = {
  ...EARTH,
  venueName: "Village Underground",
  url: "https://villageunderground.co.uk/events/",
};

export const FIGHTING_COCKS: PageLayout = {
  venueName: "The Fighting Cocks",
  url: "https://the-fighting-cocks.co.uk/gigs-events/",
  event: "ul.eventinfo",
  title: "h4",
  date: ".eDate",
  time: ".eTime",
  link: "a.bttn",
  notMusic:
    /\bcomedy\b|\brockeoke\b|\bpool tournament\b|\bdungeons\b|\bdrink & draw\b|\bmovie crew\b/i,
};

export const PAPER_DRESS_VINTAGE: PageLayout = {
  venueName: "Paper Dress Vintage",
  url: "https://paperdressvintage.co.uk/by-night",
  event: ".events__event",
  title: "h4",
  date: "p:first-of-type",
  link: "a.events__event",
  notInTitle: /^Deeper Cuts: /,
};

export const SPICE_OF_LIFE: PageLayout = {
  venueName: "The Spice of Life",
  url: "https://www.spiceoflifesoho.com/events/",
  event: ".event-panel",
  title: ".event-panel__title",
  date: ".event-panel__subtitle",
  tickets: ".button-primary--event",
  notInTitle: /^Monday Lunchtime Jazz: | \(Tickets on the door only\)$/g,
  notMusic: /\bcomedy\b|^new year['’]s eve (?:early|late) show\b/i,
};

export const CAFE_OTO: PageLayout = {
  venueName: "Cafe OTO",
  url: "https://www.cafeoto.co.uk/events/",
  event: ".each-activity",
  title: ".each-header a, .each-header .suffix",
  date: ".each-header:first-child",
  link: ".each-header a",
  price: ".each-price",
  notInTitle: /^(?:matinee|evening) – /i,
  ignore: 'style, a[href="/membership/"]', // members' prices
  nextPage: (page) => page("#iscroll_other a").attr("href"),
};

export const DINGWALLS: PageLayout = {
  venueName: "Dingwalls",
  url: "https://dingwalls.com/whats-on/",
  event: ".type-gig",
  title: "h1",
  date: "p.elementor-heading-title",
  link: "h1 a",
  notMusic: /\bburlesque\b/i,
  nextPage: (page) => {
    // The last page links to one that isn't there
    const more = page(".e-load-more-anchor");
    return more.attr("data-page") === more.attr("data-max-page")
      ? undefined
      : more.attr("data-next-page");
  },
};

// The Windmill and The Half Moon gave permission for theirs to be read
export const WINDMILL: PageLayout = {
  venueName: "The Windmill",
  url: "https://www.windmillbrixton.co.uk/",
  event: "a.EventLink",
  title: ".title",
  date: ".when",
  link: "a.EventLink",
  price: ".price",
  notInTitle: /^NYE: | and more$/gi,
};

export const HALF_MOON: PageLayout = {
  venueName: "The Half Moon",
  // Leaves out the tribute acts, which often don't say that they are
  url: "https://tickets.halfmoon.co.uk/tickets-and-events/categories/originals",
  event: "a.Event",
  title: ".EventBlock-name",
  date: ".EventBlock-date",
  link: "a.Event",
  price: ".EventBlock-tickets",
};

export const VICTORIA: PageLayout = {
  venueName: "The Victoria",
  url: "https://www.jaguarshoes.com/pages/events",
  // The page covers two other venues too
  event: '.jsc-card[data-venue="the-victoria"]',
  title: ".jsc-title",
  date: ".jsc-date",
  tickets: ".jsc-tickets",
  price: ".jsc-price",
  acts: ".jsc-act-name",
  notInTitle: / \+ dj [^+]+$|(?<=\+ )guest /gi,
  notMusic: /^wax & wine\b/i,
};

export const WATER_RATS: PageLayout = {
  venueName: "The Water Rats",
  url: "https://www.thewaterratsvenue.london/listings/",
  event: "div:has(> .event_desc)",
  title: ".event_title",
  date: ".event_date",
  time: ".event_time",
  link: ".event_desc a",
  notInTitle: / \| London, The Water Rats$/,
  notMusic: /^page to stage\b/i,
};

export const HARRISON: PageLayout = {
  venueName: "The Harrison",
  url: "https://harrisonvenuelondon.com/harrison-venue-events-gigs-kings-cross/",
  event: ".mec-event-article",
  title: ".mec-event-title",
  date: ".mec-event-date",
  time: ".mec-start-time",
  tickets: ".mec-event-title a", // the same for every date of a regular night
  price: ".mec-cost",
  notMusic: /\bpoetry\b/i,
};

export const MASCARA_BAR: PageLayout = {
  venueName: "Mascara Bar",
  url: "https://www.mascarabar.co.uk/entertainment",
  event: ".views-field",
  title: ".card-title",
  date: "h3",
  tickets: ".card-title a", // its address changes between visits
  price: ".card-footer",
};

// The rest are read as well as Ticketmaster, which only has some of their gigs

// Its class names end in a code that changes when the site is rebuilt
export const KOKO: PageLayout = {
  venueName: "KOKO",
  url: "https://www.koko.co.uk/whats-on",
  event: '[class*="EventTile"][class*="__component"]',
  title: '[class*="__title"]',
  date: '[class*="__date"]',
  link: "a",
  clubNight: '[class*="__venue"]:contains("Electronic Nights")',
  notInTitle: /^an evening in support of .+? ft | & (?:more|friends)$/gi,
};

export const SCALA: PageLayout = {
  venueName: "Scala",
  url: "https://scala.co.uk/all-events-list/",
  event: ".tb-event-item-a",
  title: "h2",
  date: ".date-a",
  time: ".time-a",
  link: "h2 a",
  tickets: ".left-morebox a",
  price: ".time-a",
  support: ".tb-event-subtitle-a",
  clubNight: '[style*="#6B94DE"]', // the colour of its club nights
  notInTitle: / \[live\]$| : london$/i,
};

export const UNION_CHAPEL: PageLayout = {
  venueName: "Union Chapel",
  url: "https://unionchapel.org.uk/venue/whats-on",
  event: "div.group:has(h2)",
  title: "h2",
  date: "p",
  link: "a.btn-outline-dark",
  tickets: "a.btn-primary",
  notInTitle: / together, acoustic\b.*$/i,
  notMusic:
    /\bgong bath\b|\bguided tour\b|\bstand up\b|\bfellowship\b|^instant classics\b|\bat the chapel\b|\bjam$/i,
};

export const NEW_CROSS_INN: PageLayout = {
  venueName: "New Cross Inn",
  url: "https://www.newcrossinn.com/gigs/",
  event: "li:has(.nci-event-name)",
  title: ".nci-event-name",
  date: "dd",
  link: "a",
  notInTitle: / - NYE at the NXI$/,
};

export const BARFLY: PageLayout = {
  venueName: "Barfly",
  url: "https://www.barflycamden.com/whatson",
  event: ".collection-list .barfly--event--card--wrapper", // not the pub's own
  title: ".barfly--event--card--title",
  date: ".barfly--event--card--date",
  link: ".barfly--event--card--image--wrapper",
  tickets: ".barfly--event--card--buy--tickets--wrapper a",
  clubNight: '.event--category--identifier:contains("CLUB")',
  notInTitle: /^Camden Rocks All Dayer - | (?:&|\+) more$/gi,
};

export const HUNDRED_CLUB: PageLayout = {
  venueName: "The 100 Club",
  url: "https://www.the100club.co.uk/events/",
  event: ".event-post",
  title: "h2",
  date: ".date",
  time: ".time",
  tickets: "a.wrap", // the same for every night of a festival
  price: ".price",
  notInTitle:
    /^(?:Resolution \d{4}|100 Club .+ Festival|Tuesday Blues): |^Dork ‘[^’]+’ – | \+ DJ [^+]+$/g,
  nextPage: (page) => page(".next-posts a").attr("href"),
};

// The Garage's and The Grace's sites are built the same way. Each page has the
// next two or three months, and the rest load as it's scrolled
export const OSLO: PageLayout = {
  venueName: "Oslo",
  url: "https://www.oslohackney.com/events/",
  event: ".guide__grid-col",
  title: ".card__heading",
  date: ".card__strip-heading:last-of-type",
  link: "a.card__heading",
  tickets: ".js-gig-guide-tickets",
  support: ".card__description",
  clubNight:
    '.card__heading:contains("[CLUB]"), .card__heading:contains("[Club]")',
};

export const GARAGE: PageLayout = {
  ...OSLO,
  venueName: "The Garage",
  url: "https://www.thegarage.london/live/",
};

export const GRACE: PageLayout = {
  ...OSLO,
  venueName: "The Grace",
  url: "https://www.thegrace.london/whats-on/",
};

export async function readVenuePage(layout: PageLayout): Promise<Listings> {
  const events: SiteEvent[] = [];
  let url: string | undefined = layout.url;
  while (url) {
    const page = load(await fetchPage(url));
    events.push(...eventsOn(page, layout));
    const next = layout.nextPage?.(page);
    url = next && new URL(next, url).href;
  }
  return readSiteEvents(events, layout.venueName);
}

export function eventsOn(page: CheerioAPI, layout: PageLayout): SiteEvent[] {
  if (layout.ignore) page(layout.ignore).remove();
  return page(layout.event)
    .toArray()
    .flatMap((element) => {
      const event = page(element);
      const textOf = (selector?: string) =>
        selector ? tidy(event.find(selector).text()) : "";
      const linkTo = (selector?: string) => {
        const href =
          selector && event.find(selector).addBack(selector).attr("href");
        return href ? URL.parse(href.trim(), layout.url) : null;
      };

      event.find(layout.title).find("br").replaceWith(" + ");
      const parts = event.find(layout.title).toArray();
      const title = tidy(parts.map((part) => page(part).text()).join(" "));
      if (!title) return [];
      const name = title.replace(layout.notInTitle ?? "", "");

      const date = event.find(layout.date).first();
      const day = dayIn(date.attr("datetime") ?? tidy(date.text()));
      const doors = timeIn(textOf(layout.time ?? layout.date));
      const link = linkTo(layout.link);
      return {
        id: link ? link.pathname + link.search : `${day} ${name}`,
        title: name,
        day,
        doors,
        genres: textOf(layout.genres).split(/,\s*/),
        price: textOf(layout.price),
        status: "scheduled" as const,
        pageUrl: link?.href ?? layout.url,
        ticketUrl: linkTo(layout.tickets)?.href ?? null,
        support: layout.acts
          ? event
              .find(layout.acts)
              .toArray()
              .map((act) => tidy(page(act).text()))
          : actsInSupport(textOf(layout.support)),
        notAGig:
          (layout.label ? labelReason(textOf(layout.label)) : null) ??
          (layout.clubNight && event.find(layout.clubNight).length > 0
            ? "club night"
            : null) ??
          (layout.notMusic?.test(title) ? "not music" : null) ??
          (doors && isClubHours(doors) ? "club night" : null),
      };
    });
}

function labelReason(label: string): string | null {
  if (/^gig$/i.test(label)) return null;
  return /^club$/i.test(label) ? "club night" : "not labelled as a gig";
}

function tidy(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
