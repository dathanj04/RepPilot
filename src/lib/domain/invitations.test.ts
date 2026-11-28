import { describe, expect, it } from "vitest";
import { evaluateConfirmationLink } from "./invitations";

const now = new Date("2026-11-27T18:00:00.000Z");
const expiresAt = new Date("2026-11-28T18:00:00.000Z");

describe("lunch confirmation link replay protection", () => {
  it("accepts an active scheduled lunch", () => {
    expect(evaluateConfirmationLink({ revoked: false, expiresAt, now, bookingStatus: "SCHEDULED" })).toEqual({ ok: true });
  });

  it("rejects a previously confirmed lunch", () => {
    expect(evaluateConfirmationLink({ revoked: false, expiresAt, now, bookingStatus: "CONFIRMED" })).toEqual({
      ok: false,
      reason: "This lunch is already confirmed.",
    });
  });

  it("rejects a revoked token even if lunch is still scheduled", () => {
    expect(evaluateConfirmationLink({ revoked: true, expiresAt, now, bookingStatus: "SCHEDULED" }).ok).toBe(false);
  });

  it("rejects expired and canceled confirmations", () => {
    expect(evaluateConfirmationLink({ revoked: false, expiresAt: now, now, bookingStatus: "SCHEDULED" }).ok).toBe(false);
    expect(evaluateConfirmationLink({ revoked: false, expiresAt, now, bookingStatus: "CANCELED" }).ok).toBe(false);
  });
});
