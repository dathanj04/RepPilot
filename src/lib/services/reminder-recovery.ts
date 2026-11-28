import type { Db } from "../db";
import { validateReminderRecovery } from "../domain/reminder-recovery";
import { canEditTeamRecords } from "../permissions";

export async function recoverOfficeReminder(db: Db, input: {
  organizationId: string;
  userId: string;
  roleKey: string;
  bookingId: string;
  reminderId: string;
  recipientEmail: string;
  now: Date;
}) {
  if (!input.bookingId || !input.reminderId) {
    return { ok: false as const, error: "Choose a lunch and reminder." };
  }
  // Serialize correction against other recovery attempts. The scheduler only
  // claims SCHEDULED reminders, so NEEDS_ATTENTION remains unclaimed until requeued.
  return db.$transaction(async (tx) => {
    const booking = await tx.lunchBooking.findFirst({
      where: { id: input.bookingId, organizationId: input.organizationId },
      include: { account: true, invitation: true },
    });
    if (!booking || (!canEditTeamRecords(input.roleKey) && booking.representativeId !== input.userId)) {
      return { ok: false as const, error: "This lunch is not available to you." };
    }

    await tx.$queryRaw`SELECT id FROM "LunchReminder" WHERE id = ${input.reminderId} FOR UPDATE`;
    const reminder = await tx.lunchReminder.findFirst({
      where: { id: input.reminderId, bookingId: booking.id, organizationId: input.organizationId },
    });
    if (!reminder) {
      return { ok: false as const, error: "That reminder does not belong to this lunch." };
    }
    const delivered = await tx.notificationDelivery.findUnique({
      where: { idempotencyKey: reminder.idempotencyKey },
      select: { status: true },
    });
    const decision = validateReminderRecovery({
      reminderStatus: reminder.status,
      reminderKind: reminder.kind,
      bookingStatus: booking.status,
      bookingConfirmedAt: booking.confirmedAt,
      bookingStartsAt: booking.slotStartsAt,
      now: input.now,
      email: input.recipientEmail,
      alreadyDelivered: delivered?.status === "sent" || delivered?.status === "sending",
    });
    if (!decision.ok) return decision;

    // Invitations belong to one booking, unlike a shared practice Account.
    // Prefer correcting its recipient instead of changing every other lunch's
    // destination. When no invitation exists, update the account contact.
    if (booking.invitationId) {
      await tx.lunchInvitation.update({
        where: { id: booking.invitationId },
        data: { recipientEmail: decision.email },
      });
    } else {
      await tx.account.update({
        where: { id: booking.accountId, organizationId: input.organizationId },
        data: { email: decision.email },
      });
    }
    const queued = await tx.lunchReminder.updateMany({
      where: {
        id: reminder.id,
        organizationId: input.organizationId,
        status: "NEEDS_ATTENTION",
      },
      data: { status: "SCHEDULED", scheduledFor: decision.scheduledFor, sentAt: null },
    });
    if (queued.count !== 1) {
      return { ok: false as const, error: "This reminder has already changed. Refresh and try again." };
    }
    await tx.auditLog.create({
      data: {
        organizationId: input.organizationId,
        actorId: input.userId,
        action: "reminder.recipient_corrected",
        entityType: "LunchReminder",
        entityId: reminder.id,
        metadata: {
          bookingId: booking.id,
          destination: booking.invitationId ? "invitation" : "account",
          scheduledFor: decision.scheduledFor.toISOString(),
          // Do not put personal email addresses in audit metadata.
        },
      },
    });
    return { ok: true as const, scheduledFor: decision.scheduledFor };
  });
}
