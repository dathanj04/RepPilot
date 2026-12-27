import { describe, expect, it } from "vitest";
import { isSchedulerAuthorized, reminderWindowExpired, summarizeReminderRun } from "./reminder-scheduler";

describe("scheduler authorization", () => {
  const secrets = ["render-test-value", "vercel-test-value"];
  it("allows either configured credential", () => {
    expect(isSchedulerAuthorized("Bearer render-test-value", secrets)).toBe(true);
    expect(isSchedulerAuthorized("Bearer vercel-test-value", secrets)).toBe(true);
  });
  it("rejects missing, incorrect, empty and malformed credentials", () => {
    for (const header of [null, "", "Bearer render-test-valuf", "Bearer wrong", "render-test-value", "Bearer undefined", "Bearer "]) {
      expect(isSchedulerAuthorized(header, secrets)).toBe(false);
    }
    expect(isSchedulerAuthorized("Bearer undefined", [undefined, ""])).toBe(false);
  });
});

describe("reminder windows", () => {
  const startsAt = new Date("2026-12-28T18:00:00Z");
  const stages = {
    SEVEN_DAY: new Date("2026-12-21T18:00:00Z"),
    FORTY_EIGHT_HOUR: new Date("2026-12-26T18:00:00Z"),
    TWENTY_FOUR_HOUR: new Date("2026-12-27T18:00:00Z"),
    NONRESPONSE_24H: new Date("2026-12-27T18:00:00Z"),
    DELIVERY_DAY: new Date("2026-12-28T14:00:00Z"),
  };
  it("retains current reminders and skips superseded ones", () => {
    expect(reminderWindowExpired("SEVEN_DAY", stages.SEVEN_DAY, startsAt, stages)).toBe(false);
    expect(reminderWindowExpired("SEVEN_DAY", stages.FORTY_EIGHT_HOUR, startsAt, stages)).toBe(true);
    expect(reminderWindowExpired("FORTY_EIGHT_HOUR", stages.TWENTY_FOUR_HOUR, startsAt, stages)).toBe(true);
    expect(reminderWindowExpired("TWENTY_FOUR_HOUR", stages.TWENTY_FOUR_HOUR, startsAt, stages)).toBe(false);
    expect(reminderWindowExpired("TWENTY_FOUR_HOUR", stages.DELIVERY_DAY, startsAt, stages)).toBe(true);
    expect(reminderWindowExpired("NONRESPONSE_24H", stages.DELIVERY_DAY, startsAt, stages)).toBe(true);
    expect(reminderWindowExpired("DELIVERY_DAY", stages.DELIVERY_DAY, startsAt, stages)).toBe(false);
    expect(reminderWindowExpired("DELIVERY_DAY", startsAt, startsAt, stages)).toBe(true);
  });
  it("never sends a reminder after appointment start", () => {
    const now = new Date(startsAt.getTime() + 1);
    for (const kind of Object.keys(stages) as Array<keyof typeof stages>) {
      expect(reminderWindowExpired(kind, now, startsAt, stages)).toBe(true);
    }
  });
});

describe("scheduler response", () => {
  it("returns a numeric failure count even when nothing is due", () => {
    expect(summarizeReminderRun([])).toEqual({ processed: 0, failed: 0 });
    expect(summarizeReminderRun([{ status: "sent" }, { status: "skipped_expired" }, { status: "failed" }]))
      .toEqual({ processed: 3, failed: 1 });
  });
});
