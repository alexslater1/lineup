import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Gig, Venue } from "../lib/gigs.ts";
import type { GigMark, Mark } from "../lib/marks.ts";
import { GigDetails } from "./GigDetails.tsx";

const VENUE: Venue = {
  id: "foundry",
  name: "The Foundry",
  listingsUrl: "https://example.com/foundry",
  lastReadAt: "2027-03-01T03:17:00Z",
  listed: true,
  collected: true,
};

const GIG: Gig = {
  id: 1,
  venueId: "foundry",
  source: "dice",
  sourceId: "a1",
  night: "2027-03-01",
  startsAt: null,
  title: "Mara Quill",
  genre: null,
  priceFrom: null,
  priceTo: null,
  status: "scheduled",
  movedFrom: null,
  ticketUrl: "https://example.com/tickets/1",
  listed: true,
  artists: [
    {
      id: 7,
      name: "Mara Quill",
      spotifyId: null,
      spotifyIsGuess: false,
      chosenPage: null,
      youtubeUrl: null,
      instagramUrl: null,
    },
  ],
};

function render(
  editable: boolean,
  mark: Mark,
  gigMark: GigMark | null = null,
  gig = GIG,
) {
  return renderToString(
    <GigDetails
      gig={gig}
      venue={VENUE}
      marks={new Map([[7, mark]])}
      gigMark={gigMark}
      editable={editable}
      onMark={async () => null}
      onMarkGig={async () => null}
      onChoosePage={async () => null}
    />,
  );
}

describe("GigDetails", () => {
  it("shows a visitor the mark with nothing to change it", () => {
    const html = render(false, "cross");
    expect(html).toContain("Crossed off");
    expect(html).not.toContain("<button");
  });

  it("gives the owner a button for each mark, with theirs pressed", () => {
    const html = render(true, "cross");
    expect(html.match(/aria-pressed/g)).toHaveLength(5);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Cross</);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });

  it("has no ticket link for a gig without one", () => {
    expect(render(false, "heard")).toContain("See tickets");
    expect(
      render(false, "heard", null, { ...GIG, ticketUrl: null }),
    ).not.toContain("See tickets");
  });

  it("credits The List, with a link to the event there", () => {
    const html = render(false, "heard", null, { ...GIG, source: "the-list" });
    expect(html).toMatch(
      /href="https:\/\/example.com\/tickets\/1"[^>]*>Listed by The List</,
    );
    expect(html).not.toContain("See tickets");
  });

  it("presses the owner's mark for the gig", () => {
    const html = render(true, "heard", "going");
    expect(html).toMatch(/aria-pressed="true"[^>]*>Going</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Interested</);
  });
});
