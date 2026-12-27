import { timingSafeEqual } from "node:crypto";
import type { ReminderKind } from "./reminders";

export function isSchedulerAuthorized(
  authorization: string | null,
  secrets: readonly (string | undefined)[],
): boolean {
  if (!authorization) return false;
  const supplied = Buffer.from(authorization);
  return secrets.some((secret) => {
    if (!secret) return false;
    const expected = Buffer.from(`Bearer ${secret}`);
    return expected.length === supplied.length && timingSafeEqual(expected, supplied);
  });
}

// Do not send outdated reminders after a later stage has become due.
export function reminderWindowExpired(
  kind: ReminderKind,
  now: Date,
  startsAt: Date,
  stages: Record<ReminderKind, Date>,
): boolean {
  if (now >= startsAt) return true;
  if (kind === "SEVEN_DAY") return now >= stages.FORTY_EIGHT_HOUR;
  if (kind === "FORTY_EIGHT_HOUR") return now >= stages.TWENTY_FOUR_HOUR;
  if (kind === "TWENTY_FOUR_HOUR" || kind === "NONRESPONSE_24H") {
    return now >= stages.DELIVERY_DAY;
  }
  return false;
}

export function summarizeReminderRun(results: readonly { status: string }[]) {
  const failed = results.filter((result) => result.status === "failed").length;
  return { processed: results.length, failed };
}
