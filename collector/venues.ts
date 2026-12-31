import type { Listings } from "./gig.ts";
import { readAcesAndEights } from "./sources/acesAndEights.ts";
import { readCalendar } from "./sources/eventsCalendar.ts";
import { readHopeAndAnchor } from "./sources/hopeAndAnchor.ts";
import { readIvyHouse } from "./sources/ivyHouse.ts";
import { readMothClub } from "./sources/mothClub.ts";
import { readSquarespace } from "./sources/squarespace.ts";
import { onTheList } from "./sources/theList.ts";
import { readTheSocial } from "./sources/theSocial.ts";
import * as pages from "./sources/venuePages.ts";

/** What a venue needs to be on the site, whether or not it can be read. */
export interface VenueDetails {
  id: string;
  name: string;
  listingsUrl: string;
}

export interface TicketmasterVenue extends VenueDetails {
  /** Ticketmaster lists some venues more than once, or each room separately. */
  ticketmasterIds: string[];
  /** Its own site, for a venue with gigs that Ticketmaster doesn't have. */
  readSite?: () => Promise<Listings>;
}

/** A venue with DICE's widget on its listings page, and DICE's name for it. */
export interface DiceVenue extends VenueDetails {
  diceName: string;
}

/** A venue read from a web page, which is its own site's unless source says. */
export interface SiteVenue extends VenueDetails {
  source?: string;
  readSite: () => Promise<Listings>;
}

export type Venue = TicketmasterVenue | DiceVenue | SiteVenue;

export const VENUES: Venue[] = [
  {
    id: "100-club",
    name: "The 100 Club",
    listingsUrl: "https://www.the100club.co.uk/events/",
    ticketmasterIds: ["KovZpZAnkn1A"],
    readSite: () => pages.readVenuePage(pages.HUNDRED_CLUB),
  },
  {
    id: "229",
    name: "229",
    listingsUrl: "https://229.london/whatson/",
    ticketmasterIds: ["KovZ9177kaV"],
  },
  {
    id: "aces-and-eights",
    name: "Aces and Eights",
    listingsUrl: "https://www.acesandeightssaloonbar.com/events/",
    readSite: readAcesAndEights,
  },
  {
    id: "alexandra-palace",
    name: "Alexandra Palace",
    listingsUrl: "https://www.alexandrapalace.com/whats-on/",
    // The main hall, the theatre and the park
    ticketmasterIds: ["KovZpZAn61lA", "KovZ9177LEf", "KovZ91771L7"],
  },
  {
    id: "amersham-arms",
    name: "The Amersham Arms",
    listingsUrl: "https://amershamarms.co.uk/events/",
    readSite: () =>
      // Its feed works, but there's often nothing in it
      readCalendar("https://amershamarms.co.uk", "The Amersham Arms", {
        canBeEmpty: true,
      }),
  },
  {
    id: "barfly",
    name: "Barfly",
    listingsUrl: "https://www.barflycamden.com/whatson",
    ticketmasterIds: ["KovZ9177aoV"],
    readSite: () => pages.readVenuePage(pages.BARFLY),
  },
  {
    id: "betsey-trotwood",
    name: "The Betsey Trotwood",
    listingsUrl: "https://www.thebetsey.com/music-events",
    readSite: () =>
      readSquarespace(
        "https://www.thebetsey.com/music-events",
        "The Betsey Trotwood",
        /\bcomedy\b|\bpeople dancing\b/i,
      ),
  },
  {
    id: "black-heart",
    name: "The Black Heart",
    listingsUrl: "https://www.ourblackheart.com/events",
    readSite: () =>
      readSquarespace(
        "https://www.ourblackheart.com/events",
        "The Black Heart",
      ),
  },
  {
    id: "blondies",
    name: "Blondies",
    listingsUrl: "https://blondiesbar.co.uk/events",
    ticketmasterIds: ["KovZpZAn1nFA"],
  },
  {
    id: "blue-basement",
    name: "The Blue Basement",
    listingsUrl: "https://thirdmanstore.co.uk/pages/events",
    diceName: "The Blue Basement",
  },
  {
    id: "british-airways-arc",
    name: "British Airways ARC",
    listingsUrl: "https://www.britishairwaysarc.co.uk/whats-on/",
    ticketmasterIds: ["KovZ9177HFf"],
  },
  {
    id: "brixton-jamm",
    name: "Brixton Jamm",
    listingsUrl: "https://www.brixtonjamm.org/whatson",
    readSite: () =>
      readSquarespace("https://www.brixtonjamm.org/whatson", "Brixton Jamm"),
  },
  {
    id: "bush-hall",
    name: "Bush Hall",
    listingsUrl: "https://bushhallmusic.co.uk/pages/whats-on",
    ticketmasterIds: ["KovZpZAn1AAA"],
  },
  {
    id: "cafe-oto",
    name: "Cafe OTO",
    listingsUrl: "https://www.cafeoto.co.uk/events/",
    readSite: () => pages.readVenuePage(pages.CAFE_OTO),
  },
  {
    id: "colours-hoxton",
    name: "Colours Hoxton",
    listingsUrl: "https://colourshoxton.com/live-club/",
    diceName: "Colours Hoxton",
  },
  {
    id: "dingwalls",
    name: "Dingwalls",
    listingsUrl: "https://dingwalls.com/whats-on/",
    readSite: () => pages.readVenuePage(pages.DINGWALLS),
  },
  {
    id: "dome",
    name: "The Dome",
    listingsUrl: "https://www.domelondon.co.uk/whatson",
    readSite: () =>
      readSquarespace("https://www.domelondon.co.uk/whatson", "The Dome"),
  },
  {
    id: "dublin-castle",
    name: "The Dublin Castle",
    listingsUrl: "https://thedublincastle.com/",
    readSite: () => pages.readVenuePage(pages.DUBLIN_CASTLE),
  },
  {
    id: "earth",
    name: "EartH",
    listingsUrl: "https://earthackney.co.uk/events/",
    readSite: () => pages.readVenuePage(pages.EARTH),
  },
  {
    id: "electric-ballroom",
    name: "Electric Ballroom",
    listingsUrl: "https://electricballroom.co.uk/whats-on/",
    ticketmasterIds: ["KovZ9177ARf", "KovZ917761V"],
  },
  {
    id: "electric-brixton",
    name: "Electric Brixton",
    listingsUrl: "https://www.electricbrixton.uk.com/events/",
    ticketmasterIds: ["KovZ91777RV"],
  },
  {
    id: "electrowerkz",
    name: "Electrowerkz",
    listingsUrl: "https://www.electrowerkz.co.uk/whatson",
    ticketmasterIds: ["KovZpZAna1kA"],
  },
  {
    id: "eventim-apollo",
    name: "Eventim Apollo",
    listingsUrl: "https://www.eventimapollo.com/events/",
    ticketmasterIds: ["KovZpZAtadaA"],
  },
  {
    id: "falkor",
    name: "Falkor",
    listingsUrl: "https://falkor.london/whats-on",
    // The List still has it under its old name
    ...onTheList("90625-folklore", "Falkor"),
  },
  {
    id: "fiddlers-elbow",
    name: "The Fiddler's Elbow",
    listingsUrl: "https://www.thefiddlerselbow.co.uk/whos-playing",
    readSite: () =>
      readSquarespace(
        "https://www.thefiddlerselbow.co.uk/whos-playing",
        "The Fiddler's Elbow",
      ),
  },
  {
    id: "fighting-cocks",
    name: "The Fighting Cocks",
    listingsUrl: "https://the-fighting-cocks.co.uk/gigs-events/",
    readSite: () => pages.readVenuePage(pages.FIGHTING_COCKS),
  },
  {
    id: "finsbury",
    name: "The Finsbury",
    listingsUrl: "https://www.thefinsbury.co.uk/listings",
    readSite: () =>
      readSquarespace("https://www.thefinsbury.co.uk/listings", "The Finsbury"),
  },
  {
    id: "fox-and-firkin",
    name: "Fox & Firkin",
    listingsUrl: "https://foxfirkin.com/events/",
    readSite: () => readCalendar("https://foxfirkin.com", "Fox & Firkin"),
  },
  {
    id: "garage",
    name: "The Garage",
    listingsUrl: "https://www.thegarage.london/live/",
    ticketmasterIds: ["KovZ9177Akf"],
    readSite: () => pages.readVenuePage(pages.GARAGE),
  },
  {
    id: "george-tavern",
    name: "The George Tavern",
    // It has no website of its own
    listingsUrl:
      "https://www.ticketmaster.co.uk/the-george-tavern-tickets-london/venue/450751",
    ticketmasterIds: ["KovZ9177gQV"],
  },
  {
    id: "grace",
    name: "The Grace",
    listingsUrl: "https://www.thegrace.london/whats-on/",
    ticketmasterIds: ["KovZ917A2JV"],
    readSite: () => pages.readVenuePage(pages.GRACE),
  },
  {
    id: "hackney-church",
    name: "Hackney Church",
    listingsUrl: "https://hackney.church/",
    ticketmasterIds: ["KovZ91775af"],
  },
  {
    id: "half-moon",
    name: "The Half Moon",
    listingsUrl: "https://tickets.halfmoon.co.uk/",
    readSite: () => pages.readVenuePage(pages.HALF_MOON),
  },
  {
    id: "harrison",
    name: "The Harrison",
    listingsUrl:
      "https://harrisonvenuelondon.com/harrison-venue-events-gigs-kings-cross/",
    readSite: () => pages.readVenuePage(pages.HARRISON),
  },
  {
    id: "heaven",
    name: "Heaven",
    listingsUrl: "https://g-a-yandheaven.co.uk/listings/",
    ticketmasterIds: ["KovZ9177Aa7"],
  },
  {
    id: "hope-and-anchor",
    name: "Hope & Anchor",
    listingsUrl: "https://hopeandanchor.info/",
    readSite: readHopeAndAnchor,
  },
  {
    id: "ica",
    name: "ICA",
    listingsUrl: "https://www.ica.art/live",
    ticketmasterIds: ["KovZpZAnEeJA"],
  },
  {
    id: "islington-assembly-hall",
    name: "Islington Assembly Hall",
    listingsUrl: "https://islingtonassemblyhall.co.uk/events/",
    ticketmasterIds: ["KovZ9177akf"],
  },
  {
    id: "ivy-house",
    name: "The Ivy House",
    listingsUrl: "https://www.ivyhousenunhead.com/whats-on",
    readSite: readIvyHouse,
  },
  {
    id: "koko",
    name: "KOKO",
    listingsUrl: "https://www.koko.co.uk/whats-on",
    ticketmasterIds: ["KovZ91777W7"],
    readSite: () => pages.readVenuePage(pages.KOKO),
  },
  {
    id: "lexington",
    name: "The Lexington",
    listingsUrl: "https://www.thelexington.co.uk/events.php",
    readSite: () => pages.readVenuePage(pages.LEXINGTON),
  },
  {
    id: "lower-third",
    name: "The Lower Third",
    listingsUrl: "https://thelowerthird.co.uk/whats-on/",
    ticketmasterIds: ["KovZ9177PP7", "KovZ9177qb0"],
  },
  {
    id: "mascara-bar",
    name: "Mascara Bar",
    listingsUrl: "https://www.mascarabar.co.uk/entertainment",
    readSite: () => pages.readVenuePage(pages.MASCARA_BAR),
  },
  {
    id: "moth-club",
    name: "MOTH Club",
    listingsUrl: "https://mothclub.co.uk/All-Events",
    readSite: readMothClub,
  },
  {
    id: "nambucca",
    name: "Nambucca",
    listingsUrl: "https://nambucca.co.uk/",
    ticketmasterIds: ["KovZpZAtFJeA"],
  },
  {
    id: "new-cross-inn",
    name: "New Cross Inn",
    listingsUrl: "https://www.newcrossinn.com/gigs/",
    ticketmasterIds: ["KovZpZAt6AEA"],
    readSite: () => pages.readVenuePage(pages.NEW_CROSS_INN),
  },
  {
    id: "new-river-studios",
    name: "New River Studios",
    listingsUrl: "https://newriverstudios.com/events/",
    readSite: () =>
      readCalendar("https://newriverstudios.com", "New River Studios"),
  },
  {
    id: "notting-hill-arts-club",
    name: "Notting Hill Arts Club",
    listingsUrl: "https://nottinghillartsclub.com/events-list/",
    ...onTheList("58821-notting-hill-arts-club", "Notting Hill Arts Club"),
  },
  {
    id: "o2",
    name: "The O2",
    listingsUrl: "https://www.theo2.co.uk/events",
    // The arena and indigo
    ticketmasterIds: ["KovZ9177PFf", "KovZ9177Ns7"],
  },
  {
    id: "o2-academy-brixton",
    name: "O2 Academy Brixton",
    listingsUrl: "https://www.academymusicgroup.com/o2academybrixton/events",
    ticketmasterIds: ["KovZ91777af"],
  },
  {
    id: "o2-academy-islington",
    name: "O2 Academy Islington",
    listingsUrl: "https://www.academymusicgroup.com/o2academyislington/events",
    ticketmasterIds: ["KovZ91771U0", "KovZ9177F6V"],
  },
  {
    id: "o2-forum-kentish-town",
    name: "O2 Forum Kentish Town",
    listingsUrl: "https://www.academymusicgroup.com/o2forumkentishtown/events",
    ticketmasterIds: ["KovZ9177AAV"],
  },
  {
    id: "o2-shepherds-bush-empire",
    name: "O2 Shepherd's Bush Empire",
    listingsUrl:
      "https://www.academymusicgroup.com/o2shepherdsbushempire/events",
    ticketmasterIds: ["KovZ9177AO7"],
  },
  {
    id: "old-blue-last",
    name: "The Old Blue Last",
    listingsUrl: "https://www.theoldbluelast.com/tickets",
    diceName: "The Old Blue Last",
  },
  {
    id: "oslo",
    name: "Oslo",
    listingsUrl: "https://www.oslohackney.com/events/",
    ticketmasterIds: ["KovZ9177nv0", "KovZpZAl61dA"],
    readSite: () => pages.readVenuePage(pages.OSLO),
  },
  {
    id: "outernet",
    name: "Outernet",
    listingsUrl: "https://www.outernet.com/events/outernet-live",
    ticketmasterIds: ["KovZ917AIjH"],
  },
  {
    id: "ovo-arena-wembley",
    name: "OVO Arena Wembley",
    listingsUrl: "https://www.ovoarena.co.uk/events",
    ticketmasterIds: ["KovZ9177yOV"],
  },
  {
    id: "paper-dress-vintage",
    name: "Paper Dress Vintage",
    listingsUrl: "https://paperdressvintage.co.uk/by-night",
    readSite: () => pages.readVenuePage(pages.PAPER_DRESS_VINTAGE),
  },
  {
    id: "rough-trade-denmark-street",
    name: "Rough Trade Denmark Street",
    listingsUrl: "https://www.roughtrade.com/en-gb/events/denmark-street",
    ...onTheList("142039-rough-trade", "Rough Trade Denmark Street"),
  },
  {
    id: "rough-trade-east",
    name: "Rough Trade East",
    listingsUrl: "https://www.roughtrade.com/en-gb/events/east-london",
    ...onTheList("110792-rough-trade-east", "Rough Trade East"),
  },
  {
    id: "rough-trade-west",
    name: "Rough Trade West",
    listingsUrl: "https://www.roughtrade.com/en-gb/events/west-london",
    ...onTheList("129824-rough-trade-west", "Rough Trade West"),
  },
  {
    id: "roundhouse",
    name: "Roundhouse",
    listingsUrl: "https://www.roundhouse.org.uk/whats-on/",
    ticketmasterIds: ["KovZpZAn6k6A"],
  },
  {
    id: "scala",
    name: "Scala",
    listingsUrl: "https://scala.co.uk/all-events-list/",
    ticketmasterIds: ["KovZ91776r0"],
    readSite: () => pages.readVenuePage(pages.SCALA),
  },
  {
    id: "sebright-arms",
    name: "Sebright Arms",
    listingsUrl: "https://www.sebrightarms.com/sebright-arms-whats-on",
    diceName: "Sebright Arms",
  },
  {
    id: "shacklewell-arms",
    name: "The Shacklewell Arms",
    listingsUrl: "https://www.shacklewellarms.com/events",
    diceName: "The Shacklewell Arms",
  },
  {
    id: "the-social",
    name: "The Social",
    listingsUrl: "https://www.thesocial.com/events/",
    readSite: readTheSocial,
  },
  {
    id: "spice-of-life",
    name: "The Spice of Life",
    listingsUrl: "https://www.spiceoflifesoho.com/events/",
    readSite: () => pages.readVenuePage(pages.SPICE_OF_LIFE),
  },
  {
    id: "st-matthias-church",
    name: "St Matthias Church",
    // Its own site doesn't list gigs
    listingsUrl:
      "https://www.ticketmaster.co.uk/st-matthias-church-tickets-london/venue/254667",
    ticketmasterIds: ["KovZ9177kqf"],
  },
  {
    id: "st-pancras-old-church",
    name: "St Pancras Old Church",
    listingsUrl:
      "https://stpancrasoldchurch.posp.co.uk/concerts-gigs-event-hire/",
    ticketmasterIds: ["KovZ91779gV"],
  },
  {
    id: "strongroom",
    name: "Strongroom",
    listingsUrl: "https://www.strongroombar.com/whats-on/",
    diceName: "Strongroom",
  },
  {
    id: "troubadour",
    name: "The Troubadour",
    listingsUrl: "https://www.troubadourlondon.com/all-events",
    ticketmasterIds: ["KovZ9177XdV"],
  },
  {
    id: "troxy",
    name: "Troxy",
    listingsUrl: "https://troxy.co.uk/whats-on/",
    ticketmasterIds: ["KovZ917AV2_"],
  },
  {
    id: "underworld",
    name: "The Underworld",
    listingsUrl: "https://www.theunderworldcamden.co.uk/",
    ticketmasterIds: ["KovZ9177kof"],
  },
  {
    id: "union-chapel",
    name: "Union Chapel",
    listingsUrl: "https://unionchapel.org.uk/venue/whats-on",
    ticketmasterIds: ["KovZ9177ko0"],
    readSite: () => pages.readVenuePage(pages.UNION_CHAPEL),
  },
  {
    id: "victoria",
    name: "The Victoria",
    listingsUrl: "https://www.jaguarshoes.com/pages/events",
    readSite: () => pages.readVenuePage(pages.VICTORIA),
  },
  {
    id: "village-underground",
    name: "Village Underground",
    listingsUrl: "https://villageunderground.co.uk/events/",
    readSite: () => pages.readVenuePage(pages.VILLAGE_UNDERGROUND),
  },
  {
    id: "waiting-room",
    name: "The Waiting Room",
    listingsUrl: "https://thewaitingroomn16.com/",
    readSite: () => pages.readVenuePage(pages.WAITING_ROOM),
  },
  {
    id: "water-rats",
    name: "The Water Rats",
    listingsUrl: "https://www.thewaterratsvenue.london/listings/",
    readSite: () => pages.readVenuePage(pages.WATER_RATS),
  },
  {
    id: "windmill",
    name: "The Windmill",
    listingsUrl: "https://www.windmillbrixton.co.uk/",
    readSite: () => pages.readVenuePage(pages.WINDMILL),
  },
];

/**
 * Venues that can't be read, or have too little on for a reader to be worth it.
 * They're links on the site, and can have gigs added by hand.
 */
export const LINKED_VENUES: VenueDetails[] = [
  {
    id: "apple-music-hall",
    name: "Apple Music Hall",
    listingsUrl: "https://www.applemusichall.com/tickets",
  },
  // Its terms only allow its text to be used personally
  {
    id: "elephants-head",
    name: "The Elephant's Head",
    listingsUrl: "https://www.elephantsheadcamden.com/whats-on",
  },
  {
    id: "radial",
    name: "Radial",
    listingsUrl: "https://www.radial.london/whats-on",
  },
  // Both share one page, and its terms only allow personal use
  {
    id: "signature-brew-blackhorse-road",
    name: "Signature Brew Blackhorse Road",
    listingsUrl: "https://events.signaturebrew.co.uk/",
  },
  {
    id: "signature-brew-haggerston",
    name: "Signature Brew Haggerston",
    listingsUrl: "https://events.signaturebrew.co.uk/",
  },
];
