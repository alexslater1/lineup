import { parseRobots, type Robots } from "./robots.ts";

const SHORTEST_GAP = 2; // seconds between requests to one site

// Far more than any site has. It stops one whose pages never end from using up
// the daily job's time
const MOST_PAGES = 40;

const robotsBySite = new Map<string, Promise<Robots>>();
const lastStarts = new Map<string, number>();
const pagesRead = new Map<string, number>();

/**
 * Reads a page or feed from a venue's site, as slowly as its robots.txt asks.
 * Fails if that rules the page out, and never tries twice.
 */
export async function fetchPage(url: string): Promise<string> {
  const { origin, host, pathname, search } = new URL(url);
  if (!robotsBySite.has(origin)) robotsBySite.set(origin, fetchRobots(origin));
  const robots = await robotsBySite.get(origin)!;
  if (!robots.allows(pathname + search)) {
    throw new Error(`${host}'s robots.txt rules out ${pathname}`);
  }

  const count = (pagesRead.get(origin) ?? 0) + 1;
  if (count > MOST_PAGES) throw new Error(`${host} has too many pages`);
  pagesRead.set(origin, count);

  const response = await request(url, robots.crawlDelay);
  if (!response.ok) throw new Error(`${host} answered ${response.status}`);
  return response.text();
}

async function fetchRobots(origin: string): Promise<Robots> {
  const response = await request(`${origin}/robots.txt`);
  if (response.ok) return parseRobots(await response.text());
  if (response.status === 404 || response.status === 410) {
    return parseRobots("");
  }
  throw new Error(`${origin}/robots.txt answered ${response.status}`);
}

async function request(url: string, crawlDelay = 0): Promise<Response> {
  const { origin } = new URL(url);
  const now = Date.now();
  const gap = Math.max(crawlDelay, SHORTEST_GAP) * 1000;
  const lastStart = lastStarts.get(origin);
  const start = lastStart === undefined ? now : Math.max(now, lastStart + gap);
  lastStarts.set(origin, start);
  if (start > now) {
    await new Promise((resolve) => setTimeout(resolve, start - now));
  }
  return fetch(url, {
    headers: { "User-Agent": "gigs-finder/0.1" },
    signal: AbortSignal.timeout(30_000),
  });
}
