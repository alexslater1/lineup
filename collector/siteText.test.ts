import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayIn, timeIn } from "./siteText.ts";

beforeEach(() => vi.useFakeTimers({ now: new Date("2027-03-01T12:00Z") }));
afterEach(() => vi.useRealTimers());

describe("dayIn", () => {
  it.each([
    ["2027-03-05T19:00:00+00:00", "2027-03-05"],
    ["05/03/2027", "2027-03-05"],
    ["Friday, 5th March 2027", "2027-03-05"],
    ["31 December 2026 – 1 January 2027, 8.30–3am", "2026-12-31"],
    ["5–6 March 2027", "2027-03-05"],
    ["March 5 & 6 2027", "2027-03-05"],
    ["Friday, March 05, 19:30", "2027-03-05"],
    ["Fri 5th March · 7:30pm", "2027-03-05"],
    ["Fri.05.Mar.27", "2027-03-05"],
    ["Wed 5 Jan", "2028-01-05"],
    ["Thu 31 Dec", "2026-12-31"],
    ["Feb 27", "2027-02-27"],
    ["Jan 05", "2028-01-05"],
    ["Every Monday, doors at 7pm", null],
    ["Mon 5 Mar", null], // not a Monday in any year near now
    ["", null],
  ])("reads %s", (text, day) => {
    expect(dayIn(text)).toBe(day);
  });
});

describe("timeIn", () => {
  it.each([
    ["Fri 5th March · 7:30pm", "19:30"],
    ["Sat 6th March · 9pm", "21:00"],
    ["12pm", "12:00"],
    ["12.30am", "00:30"],
    ["Doors 7.15£12 on the door", "19:15"],
    ["Doors 1.30pm", "13:30"],
    ["Friday 5 March 2027, 8.30–3am", "20:30"],
    ["7PM START / 6:30PM SET UP", "19:00"],
    ["• 09.00 — 05.00", "09:00"],
    ["19:30 - 23:00", "19:30"],
    ["£9.50, 7pm", "19:00"],
    ["From £19.04", null],
    ["£125.00", null],
    ["Friday, 5th March 2027", null],
  ])("reads %s", (text, time) => {
    expect(timeIn(text)).toBe(time);
  });
});
