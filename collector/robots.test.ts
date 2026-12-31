import { describe, expect, it } from "vitest";
import { parseRobots } from "./robots.ts";

describe("parseRobots", () => {
  it("goes by the longest rule that fits, and allowing wins a tie", () => {
    const { allows } = parseRobots(`
      User-agent: *
      Allow: /
      Disallow: /api/ # private
      Allow: /api/v1/
      Disallow: /shop
      Allow: /shop
    `);
    expect(allows("/api/v2/events")).toBe(false);
    expect(allows("/api/v1/events")).toBe(true);
    expect(allows("/shop")).toBe(true);
    expect(allows("/whats-on")).toBe(true);
  });

  it("understands wildcards and the end of a path", () => {
    const { allows } = parseRobots(
      "User-agent: *\nDisallow: /*?format=json\nDisallow: /*.ics$",
    );
    expect(allows("/gigs?format=json")).toBe(false);
    expect(allows("/gigs")).toBe(true);
    expect(allows("/gigs.ics")).toBe(false);
    expect(allows("/gigs.ics/about")).toBe(true);
  });

  it("only uses everyone's rules when it isn't named itself", () => {
    const text = "User-agent: *\nDisallow: /\n\nUser-agent: other-bot\n";
    expect(parseRobots(text).allows("/gigs")).toBe(false);
    const named = `${text}User-agent: Gigs-Finder\nDisallow: /private`;
    expect(parseRobots(named).allows("/gigs")).toBe(true);
    expect(parseRobots(named).allows("/private")).toBe(false);
  });

  it("adds up separate groups for the same name", () => {
    const { allows, crawlDelay } = parseRobots(
      "User-agent: *\nCrawl-delay: 10\nDisallow: /a\n\nUser-agent: *\nDisallow: /b",
    );
    expect(allows("/a")).toBe(false);
    expect(allows("/b")).toBe(false);
    expect(crawlDelay).toBe(10);
  });

  it("allows everything when there are no rules", () => {
    const { allows, crawlDelay } = parseRobots("User-agent: *\nDisallow:");
    expect(allows("/gigs")).toBe(true);
    expect(crawlDelay).toBe(0);
  });
});
