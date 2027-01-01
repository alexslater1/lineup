import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import App from "./App.tsx";
import { useHash } from "./components/useHash.ts";
import { useOwner } from "./data/useOwner.ts";

// Making the real client needs an address and key
vi.mock("./data/supabase.ts", () => ({ supabase: {} }));
vi.mock("./data/useOwner.ts", () => ({ useOwner: vi.fn() }));
vi.mock("./components/useHash.ts", () => ({ useHash: vi.fn() }));

function html(owner: boolean | null, hash = "") {
  vi.mocked(useOwner).mockReturnValue(owner);
  vi.mocked(useHash).mockReturnValue(hash);
  return renderToString(<App />);
}

describe("App", () => {
  it("shows the calendar to a visitor and lets them log in", () => {
    const page = html(false);
    expect(page).toContain("Coming up");
    expect(page).toContain("Log in");
    expect(page).not.toContain("Log out");
  });

  it("lets the owner log out", () => {
    const page = html(true);
    expect(page).toContain("Log out");
    expect(page).not.toContain("Log in");
  });

  it("offers neither until it knows who's logged in", () => {
    expect(html(null)).not.toMatch(/Log (in|out)/);
  });

  it("shows the diary to anyone", () => {
    for (const owner of [true, false]) {
      expect(html(owner, "#/diary")).toContain("<h1>Diary</h1>");
    }
  });

  it("keeps showing the diary to a visitor who opens a link to edit it", () => {
    for (const hash of ["#/diary/add", "#/diary/gig/1"]) {
      const page = html(false, hash);
      expect(page).toContain("<h1>Diary</h1>");
      expect(page).not.toContain("<form");
    }
  });

  it("shows the stats to anyone, linked from the diary", () => {
    for (const owner of [true, false]) {
      expect(html(owner, "#/diary")).toContain('href="#/stats"');
      expect(html(owner, "#/stats")).toContain("<h1>Stats</h1>");
    }
  });

  it("asks for a password on the login screen", () => {
    expect(html(false, "#/login")).toContain('type="password"');
    expect(html(true, "#/login")).not.toContain('type="password"');
  });
});
