import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchPage } from "./fetchPage.ts";

const starts: number[] = [];

/** Stands in for a site, noting when each request is made. */
function serve(answers: Record<string, Response>) {
  vi.stubGlobal("fetch", async (url: string) => {
    starts.push(Date.now());
    return answers[new URL(url).pathname].clone();
  });
}

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  starts.length = 0;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("fetchPage", () => {
  it("reads robots.txt once, then waits as long as it asks", async () => {
    serve({
      "/robots.txt": new Response("User-agent: *\nCrawl-delay: 10"),
      "/gigs": new Response("gigs"),
      "/more": new Response("more"),
    });
    const pages = Promise.all([
      fetchPage("https://slow.example/gigs"),
      fetchPage("https://slow.example/more"),
    ]);
    await vi.runAllTimersAsync();
    expect(await pages).toEqual(["gigs", "more"]);
    expect(starts).toEqual([0, 10_000, 20_000]);
  });

  it("leaves a page alone if robots.txt rules it out", async () => {
    serve({ "/robots.txt": new Response("User-agent: *\nDisallow: /gigs") });
    await expect(fetchPage("https://closed.example/gigs")).rejects.toThrow(
      "rules out /gigs",
    );
    expect(starts).toHaveLength(1);
  });

  it("leaves a site alone if it won't give its robots.txt", async () => {
    serve({ "/robots.txt": new Response("", { status: 403 }) });
    await expect(fetchPage("https://refused.example/gigs")).rejects.toThrow(
      "answered 403",
    );
    expect(starts).toHaveLength(1);
  });

  it("gives up on a site whose pages never end", async () => {
    serve({ "/robots.txt": new Response(""), "/gigs": new Response("gigs") });
    const readOn = async () => {
      for (;;) await fetchPage("https://endless.example/gigs");
    };
    const reading = expect(readOn()).rejects.toThrow("too many pages");
    await vi.runAllTimersAsync();
    await reading;
    expect(starts).toHaveLength(41); // with robots.txt
  });

  it("reads a site that has no robots.txt", async () => {
    serve({
      "/robots.txt": new Response("", { status: 404 }),
      "/gigs": new Response("gigs"),
    });
    const page = fetchPage("https://open.example/gigs");
    await vi.runAllTimersAsync();
    expect(await page).toBe("gigs");
  });
});
