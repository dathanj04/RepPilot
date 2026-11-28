import { describe, expect, it, vi } from "vitest";
import type { Db } from "../db";
import { recoverOfficeReminder } from "./reminder-recovery";

function testDb(options: { organizationId?: string; invitationId?: string | null; role?: string; status?: string } = {}) {
  const org = options.organizationId ?? "workspace-one";
  const booking = {
    id: "booking-one",
    organizationId: org,
    representativeId: "rep-one",
    accountId: "account-one",
    invitationId: options.invitationId === undefined ? "invite-one" : options.invitationId,
    status: options.status ?? "SCHEDULED",
    confirmedAt: null,
    slotStartsAt: new Date("2026-12-04T18:00:00.000Z"),
    account: { id: "account-one", email: null },
    invitation: { id: "invite-one", recipientEmail: null },
  };
  const tx = {
    lunchBooking: { findFirst: vi.fn(async ({ where }: { where: { organizationId: string; id: string } }) =>
      where.organizationId === org && where.id === booking.id ? booking : null) },
    $queryRaw: vi.fn(async () => []),
    lunchReminder: {
      findFirst: vi.fn(async () => ({ id: "reminder-one", bookingId: booking.id, organizationId: org,
        status: "NEEDS_ATTENTION", kind: "SEVEN_DAY", idempotencyKey: "reminder-key" })),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    notificationDelivery: { findUnique: vi.fn(async () => null) },
    lunchInvitation: { update: vi.fn(async () => ({})) },
    account: { update: vi.fn(async () => ({})) },
    auditLog: { create: vi.fn(async () => ({})) },
  };
  const db = { $transaction: async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx) };
  return { tx, db: db as unknown as Db };
}
const now = new Date("2026-11-27T18:00:00.000Z");
const recovery = { organizationId: "workspace-one", userId: "rep-one", roleKey: "REP", bookingId: "booking-one",
  reminderId: "reminder-one", recipientEmail: "office@example.org", now };

describe("office reminder recovery service tenant and ownership", () => {
  it("rejects a foreign organization without writing a reminder or recipient", async () => {
    const { db, tx } = testDb();
    const result = await recoverOfficeReminder(db, { ...recovery, organizationId: "workspace-two" });
    expect(result.ok).toBe(false);
    expect(tx.lunchReminder.updateMany).not.toHaveBeenCalled();
    expect(tx.lunchInvitation.update).not.toHaveBeenCalled();
    expect(tx.account.update).not.toHaveBeenCalled();
  });
  it("rejects an unassigned rep", async () => {
    const { db, tx } = testDb();
    const result = await recoverOfficeReminder(db, { ...recovery, userId: "other-rep" });
    expect(result.ok).toBe(false);
    expect(tx.lunchReminder.updateMany).not.toHaveBeenCalled();
  });
  it("requeues and changes only the invitation recipient for an assigned rep", async () => {
    const { db, tx } = testDb();
    const result = await recoverOfficeReminder(db, recovery);
    expect(result.ok).toBe(true);
    expect(tx.lunchInvitation.update).toHaveBeenCalledWith({
      where: { id: "invite-one" }, data: { recipientEmail: "office@example.org" },
    });
    expect(tx.account.update).not.toHaveBeenCalled();
    expect(tx.lunchReminder.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ organizationId: "workspace-one", status: "NEEDS_ATTENTION" }),
      data: expect.objectContaining({ status: "SCHEDULED", sentAt: null }),
    }));
    expect(tx.auditLog.create).toHaveBeenCalledOnce();
  });
  it("uses the organization-scoped account when booking has no invitation", async () => {
    const { db, tx } = testDb({ invitationId: null });
    const result = await recoverOfficeReminder(db, recovery);
    expect(result.ok).toBe(true);
    expect(tx.account.update).toHaveBeenCalledWith({
      where: { id: "account-one", organizationId: "workspace-one" },
      data: { email: "office@example.org" },
    });
    expect(tx.lunchInvitation.update).not.toHaveBeenCalled();
  });
});
