import { describe, expect, it } from "vitest";
import { validateReminderRecovery } from "./reminder-recovery";

const now = new Date("2026-11-27T18:00:00Z");
const valid = {
  reminderStatus: "NEEDS_ATTENTION",
  reminderKind: "SEVEN_DAY",
  bookingStatus: "SCHEDULED",
  bookingConfirmedAt: null,
  bookingStartsAt: new Date("2026-12-02T18:00:00Z"),
  now,
  email: "  office@example.org  ",
  alreadyDelivered: false,
};
describe("office reminder recovery validation", () => {
  it("requeues valid office reminder shortly in the future and trims email", () => {
    expect(validateReminderRecovery(valid)).toEqual({
      ok: true, email: "office@example.org", scheduledFor: new Date("2026-11-27T18:02:00Z"),
    });
  });
  it("rejects delivered, sending and non-actionable statuses", () => {
    expect(validateReminderRecovery({ ...valid, alreadyDelivered: true }).ok).toBe(false);
    expect(validateReminderRecovery({ ...valid, reminderStatus: "SENT" }).ok).toBe(false);
    expect(validateReminderRecovery({ ...valid, reminderStatus: "SENDING" }).ok).toBe(false);
  });
  it("rejects rep-only reminders, unapproved, canceled and expired bookings", () => {
    expect(validateReminderRecovery({ ...valid, reminderKind: "NONRESPONSE_24H" }).ok).toBe(false);
    for (const status of ["AWAITING_APPROVAL", "CANCELED", "COMPLETED"]) {
      expect(validateReminderRecovery({ ...valid, bookingStatus: status }).ok).toBe(false);
    }
    expect(validateReminderRecovery({ ...valid, bookingStartsAt: new Date("2026-11-27T18:14:00Z") }).ok).toBe(false);
  });
  it("rejects a confirmation request after office confirmation", () => {
    expect(validateReminderRecovery({
      ...valid, reminderKind: "FORTY_EIGHT_HOUR", bookingConfirmedAt: now,
    }).ok).toBe(false);
  });
  it("rejects invalid recipient addresses", () => {
    for (const email of ["", "no-at-sign", "a@example", "two words@example.org"]) {
      expect(validateReminderRecovery({ ...valid, email }).ok).toBe(false);
    }
  });
});
