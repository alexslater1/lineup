const SEPARATOR =
  /\s+\+\s*|\s+w\/\s*|\s*\/\/\s*|\s+(?:feat\.?|ft\.?|featuring)\s+/i;

// The tour, or where it is: "Pale Kites - Autumn Tour", "Pale Kites | London"
const AFTER_NAME = /\s+[-–—|]\s+.*$|:\s.*$/;
const IN_LONDON = /\s+(?:live\s+in|comes\s+to|in)\s+london!?$/i;

// "Special guests", "supports TBC", "more TBA": acts still to be announced
const PLACEHOLDER =
  /^(?:(?:very\s+)?special\s+guests?|guests?|supports?(?:\s+acts?)?|headliner|more|friends)?\s*(?:tb[ac])?$/i;

/** Whether a name on a bill only stands in for an act to be announced. */
export function isPlaceholder(name: string): boolean {
  return PLACEHOLDER.test(name);
}

/** The acts named in a title, for listings that don't give them separately. */
export function actsInTitle(title: string): string[] {
  const acts = title
    .trim()
    .split(SEPARATOR)
    .map((part) => part.replace(AFTER_NAME, "").replace(IN_LONDON, "").trim())
    .filter((act) => !isPlaceholder(act));
  return acts.length > 0 ? acts : [title.trim()];
}

// "Night Owls presents Pale Kites", "Loud Fridays #12: Pale Kites",
// "Loud Week - Day Two - Pale Kites"
const PROMOTER =
  /^.*?\bpresents?\b[\s:.…–-]*(?=\S)|^.*#\d+\b[\s:.]*(?=\S)|^(?:.*\bx\s+)?(?:independ[ae]nt venue week|ivw\d*)[\s:–-]+(?=\S)|^.*\s[-–]\s+(?:day|night) (?:\d+|one|two|three|four|five|six|seven)\s+[-–]\s+(?=\S)/i;
const IN_BRACKETS = /\s*[([][^)\]]*[)\]](?!\w)/g; // not "T(i)n Lark"
const BETWEEN_ACTS = /\s*,\s*|\s+plus\s+|\s+x\s+/i;
// "Pale Kites with special guests Night Bus and Tin Lark"
const WITH_SUPPORT =
  /\s+(?:with|plus)\s+(?:(?:very\s+)?special\s+guests?|supports?)(?:\s+from)?:?\s+/i;
/** The end of a list of acts, but not "Tin Lark and the Moths". */
export const LAST_AND = /\s+(?:&|and)\s+(?!the\b)/i;
// "Pale Kites UK Tour", "Pale Kites Farewell Show", "Pale Kites Album Launch"
const OCCASION =
  /\s+(?:(?:uk|european|world)\s+tour|(?:headline|farewell|goodbye)\s+show|headline|(?:album|ep|single)\s+launch(?:\s+(?:party|show))?)$/i;
const IN_QUOTES = /\s+(?:“[^”]+”|‘[^’]+’)$/; // the show's name
const GUEST = /^(?:very\s+)?special\s+guests?\s+(?=\S)/i;
const SPACED_DASH = /\s+[-–—]\s+/;
const SPACED_SLASH = /\s+\/\s*|\s*\/\s+/;
const ANY_SLASH = /\s*\/+\s*/;

/**
 * The acts in a title from a venue's own site, which has the whole bill in it.
 * Commas and slashes separate them there, though "Earth, Wind & Fire" is lost.
 */
export function actsInBill(title: string): string[] {
  const bill = title.replace(IN_BRACKETS, "").replace(PROMOTER, "").trim();
  // One slash could be in a name, such as AC/DC
  const slash = bill.split("/").length > 2 ? ANY_SLASH : SPACED_SLASH;
  // "Pale Kites – Night Bus – Tin Lark – Moth", as fewer could be a subtitle
  const isDashed = bill.split(SPACED_DASH).length > 3;
  const split = (text: string) => {
    const [billed, ...support] = text.split(WITH_SUPPORT);
    return [
      ...splitActs(billed),
      ...support.flatMap(splitActs).flatMap((part) => part.split(LAST_AND)),
    ];
  };
  const splitActs = (text: string) =>
    text
      .split(SEPARATOR)
      .flatMap((part) => (isDashed ? part.split(SPACED_DASH) : [part]))
      .flatMap((part) => part.split(slash))
      .flatMap((part) => part.split(BETWEEN_ACTS))
      .flatMap((part, i, parts) =>
        // "Pale Kites, Night Bus & Tin Lark", but one "&" is part of a name
        text.includes(",") && i === parts.length - 1
          ? part.split(LAST_AND)
          : [part],
      );

  // "Loud Fridays: Pale Kites + Night Bus", but not "Pale Kites: Autumn Tour"
  const afterColon = bill.match(/^[^+/]*?:\s+(.*)$/)?.[1];
  const isBill = afterColon !== undefined && split(afterColon).length > 1;
  const acts = split(isBill ? afterColon : bill)
    .map((part) =>
      part
        .replace(AFTER_NAME, "")
        .replace(IN_LONDON, "")
        .replace(/\s*[:–-]$/, "")
        .replace(IN_QUOTES, "")
        .replace(GUEST, "")
        .replace(/\s+live!?$/i, "")
        .replace(OCCASION, "")
        .trim(),
    )
    .filter((act) => !isPlaceholder(act));
  return acts.length > 0 ? acts : [title.trim()];
}

const IN_ASTERISKS = /\*+[^*]+\*+/g; // "**SOLD OUT** Pale Kites"
// "CANCELLED: Pale Kites", "Pale Kites (sold out)"
const NOTICE =
  /^[([]?(?:sold out|cancell?ed|postponed|rescheduled|new date)\b[)\]\s:!–-]*|[\s:–-]*[([]?\b(?:sold out|cancell?ed|postponed|rescheduled|new date)[)\]!]*$/gi;

/** A title without the venue's name, or notes on tickets and changes. */
export function tidyTitle(title: string, venueName: string): string {
  const name = venueName
    .replace(/^the /i, "")
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace("&", "(?:&|and)");
  const atVenue = new RegExp(
    `(?:\\s+[-–|])?(?:\\s+live)?(?:\\s+at|\\s*@|\\s+[-–|])\\s+(?:the\\s+)?${name}\\b.*$`,
    "i",
  );
  const tidied = title
    .replace(IN_ASTERISKS, " ")
    .replace(NOTICE, "")
    .replace(atVenue, "")
    .replace(/\s+/g, " ")
    .trim();
  return tidied || title.trim();
}
