const PRODUCT = "gigs-finder"; // the name in the User-Agent

export interface Robots {
  /** Whether a path, with its query, may be read. */
  allows: (path: string) => boolean;
  crawlDelay: number; // seconds
}

interface Rule {
  allow: boolean;
  path: string;
}

/** Reads the parts of a robots.txt for this project, or else for everyone. */
export function parseRobots(text: string): Robots {
  const groups = new Map<string, { rules: Rule[]; crawlDelay: number }>();
  let agents: string[] = [];
  let inRules = false;
  for (const line of text.split(/\r?\n/)) {
    const [, field, value] =
      line.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) ?? [];
    if (!field) continue;
    const name = field.toLowerCase();
    if (name === "user-agent") {
      if (inRules) agents = [];
      inRules = false;
      agents.push(value.toLowerCase());
      continue;
    }
    if (!["allow", "disallow", "crawl-delay"].includes(name)) continue;
    inRules = true;
    for (const agent of agents) {
      const group = groups.get(agent) ?? { rules: [], crawlDelay: 0 };
      groups.set(agent, group);
      if (name === "crawl-delay") group.crawlDelay = Number(value) || 0;
      // An empty "Disallow:" allows everything
      else if (value)
        group.rules.push({ allow: name === "allow", path: value });
    }
  }

  const { rules, crawlDelay } = groups.get(PRODUCT) ??
    groups.get("*") ?? { rules: [], crawlDelay: 0 };
  // The longest path that fits decides, and allowing wins a tie
  const bestFirst = rules.toSorted(
    (a, b) =>
      b.path.length - a.path.length || Number(b.allow) - Number(a.allow),
  );
  return {
    allows: (path) =>
      bestFirst.find((rule) => fits(rule.path, path))?.allow ?? true,
    crawlDelay,
  };
}

/** Rules match from the start of a path. "*" is anything and "$" is the end. */
function fits(rule: string, path: string): boolean {
  const pattern = rule
    .replace(/[\\^$.+?()[\]{}|]/g, "\\$&")
    .replaceAll("*", ".*")
    .replace(/\\\$$/, "$");
  return new RegExp(`^${pattern}`).test(path);
}
