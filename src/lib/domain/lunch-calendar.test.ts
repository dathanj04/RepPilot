import { describe, expect, it } from "vitest";
import { createLunchCalendarIcs } from "./lunch-calendar";

const booking = {
  id: "booking_123",
  officeName: "Example, Family; Clinic",
  purpose: "Educational discussion\nClinical service updates",
  startsAt: new Date("2026-12-04T18:00:00.000Z"),
  endsAt: new Date("2026-12-04T19:00:00.000Z"),
  updatedAt: new Date("2026-11-27T16:15:00.000Z"),
  location: "123 Main St, Plano, TX",
  attendeeCount: 8,
  confirmed: false,
};

describe("manual lunch calendar export", () => {
  it("generates an interoperable UTC calendar with a stable UID and CRLF line endings", () => {
    const ics = createLunchCalendarIcs(booking);
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("METHOD:PUBLISH\r\n");
    expect(ics).toContain("UID:booking_123@reppilot.app\r\n");
    expect(ics).toContain("DTSTART:20261204T180000Z\r\n");
    expect(ics).toContain("DTEND:20261204T190000Z\r\n");
    expect(ics).toContain("SUMMARY:Educational lunch - Example\\, Family\\; Clinic");
    expect(ics).toContain("LOCATION:123 Main St\\, Plano\\, TX");
    expect(ics.replace(/\r\n /g, "")).toContain("office confirmation pending");
    expect(ics).toMatch(/END:VCALENDAR\r\n$/);
  });

  it("escapes user-entered newlines and retains verified confirmation state", () => {
    const ics = createLunchCalendarIcs({ ...booking, confirmed: true });
    expect(ics).toContain("Educational discussion\\nClinical service updates");
    expect(ics).toContain("Confirmed by the office");
  });

  it("folds long Unicode text lines to 75 octets or less", () => {
    const ics = createLunchCalendarIcs({
      ...booking,
      purpose: "Team visit ".repeat(28) + "✨✨✨",
    });
    const lines = ics.split("\r\n").filter(Boolean);
    for (const line of lines) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });

  it("rejects invalid identifiers or times", () => {
    expect(() => createLunchCalendarIcs({ ...booking, id: "../../invalid" })).toThrow();
    expect(() => createLunchCalendarIcs({ ...booking, endsAt: booking.startsAt })).toThrow();
  });
});
