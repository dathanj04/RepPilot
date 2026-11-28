export const OFFICE_REMINDER_KINDS = [
  "SEVEN_DAY", "FORTY_EIGHT_HOUR", "TWENTY_FOUR_HOUR", "DELIVERY_DAY",
] as const;

export function validateReminderRecovery(input: {
  reminderStatus: string;
  reminderKind: string;
  bookingStatus: string;
  bookingConfirmedAt: Date | null;
  bookingStartsAt: Date;
  now: Date;
  email: string;
  alreadyDelivered: boolean;
}) {
  const email = input.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { ok: false as const, error: "Enter a valid office email address." };
  }
  if (input.reminderStatus !== "NEEDS_ATTENTION") {
    return { ok: false as const, error: "Only reminders needing attention can be rescheduled." };
  }
  if (!(OFFICE_REMINDER_KINDS as readonly string[]).includes(input.reminderKind)) {
    return { ok: false as const, error: "This reminder is not addressed to the office." };
  }
  if (!["SCHEDULED", "CONFIRMED"].includes(input.bookingStatus)) {
    return { ok: false as const, error: "This lunch is no longer approved and active." };
  }
  if (input.reminderKind === "FORTY_EIGHT_HOUR" && input.bookingConfirmedAt) {
    return { ok: false as const, error: "The office already confirmed this lunch; this confirmation request will not be sent." };
  }
  if (input.bookingStartsAt.getTime() <= input.now.getTime() + 15 * 60_000) {
    return { ok: false as const, error: "This lunch is too close or has already passed. The reminder was not rescheduled." };
  }
  if (input.alreadyDelivered) {
    return { ok: false as const, error: "The email provider has already accepted this reminder." };
  }
  return { ok: true as const, email, scheduledFor: new Date(input.now.getTime() + 2 * 60_000) };
}
