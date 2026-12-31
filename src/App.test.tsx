import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import App from "./App.tsx";

// Making the real client needs an address and key
vi.mock("./data/supabase.ts", () => ({ supabase: {} }));

describe("App", () => {
  it("renders the app name", () => {
    expect(renderToString(<App />)).toContain("Lineup");
  });
});
