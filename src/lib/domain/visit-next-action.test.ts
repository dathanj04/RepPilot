import { describe, expect, it } from "vitest";
import { recommendVisitNextAction } from "./visit-next-action";
const now = new Date("2026-11-27T18:00:00Z");
const base = { now, lastVisitAt: null, tasks: [], upcomingLunch: null };
describe("evidence-based account visit recommendations", () => {
  it("prioritizes overdue follow-up without guessing clinical or referral details", () => {
    const result = recommendVisitNextAction({
      ...base, tasks: [
        { title: "Review next quarter plan", dueDate: new Date("2026-12-03T18:00:00Z") },
        { title: "Send requested materials", dueDate: new Date("2026-11-25T18:00:00Z") },
      ],
    });
    expect(result.heading).toBe("Complete an overdue follow-up");
    expect(result.detail).toBe("Send requested materials");
    expect(result.evidence).toEqual(["open_tasks"]);
    expect(result.urgency).toBe("high");
  });
  it("prompts a near-term task before a meeting", () => {
    const result = recommendVisitNextAction({
      ...base,
      tasks: [{ title: "Call office manager", dueDate: new Date("2026-11-28T18:00:00Z") }],
      upcomingLunch: { startsAt: new Date("2026-11-29T18:00:00Z"), status: "CONFIRMED" },
    });
    expect(result.heading).toBe("Prepare the next follow-up");
  });
  it("does not recommend canceled lunches", () => {
    const lunch = { startsAt: new Date("2026-11-29T18:00:00Z"), status: "CANCELED" };
    expect(recommendVisitNextAction({ ...base, upcomingLunch: lunch }).evidence).toEqual([]);
  });
  it("shows approved upcoming lunch and explains why", () => {
    const next = recommendVisitNextAction({
      ...base, upcomingLunch: { startsAt: new Date("2026-11-29T18:00:00Z"), status: "SCHEDULED" },
    });
    expect(next.evidence).toEqual(["upcoming_lunch"]);
    expect(next.reason).toContain("approved lunch");
  });
  it("uses last recorded visit only as a review prompt, not interest prediction", () => {
    const next = recommendVisitNextAction({ ...base, lastVisitAt: new Date("2026-10-01T18:00:00Z") });
    expect(next.heading).toContain("return visit");
    expect(next.reason).toContain("not a prediction");
  });
  it("falls back when no evidence exists", () => {
    const next = recommendVisitNextAction(base);
    expect(next.evidence).toEqual([]);
    expect(next.heading).toContain("introductory visit");
  });
  it("does not claim due dates when tasks have none", () => {
    const next = recommendVisitNextAction({
      ...base, tasks: [{ title: "  Prepare educational materials  ", dueDate: null }],
    });
    expect(next.detail).toBe("Prepare educational materials");
    expect(next.reason).toContain("without an immediate deadline");
  });
});
