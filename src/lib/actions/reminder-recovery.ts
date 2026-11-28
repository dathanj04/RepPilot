"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusinessUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recoverOfficeReminder } from "@/lib/services/reminder-recovery";

export async function recoverOfficeReminderAction(formData: FormData) {
  const user = await requireBusinessUser();
  const bookingId = String(formData.get("bookingId") ?? "");
  const reminderId = String(formData.get("reminderId") ?? "");
  const recipientEmail = String(formData.get("recipientEmail") ?? "");
  const result = await recoverOfficeReminder(prisma, {
    organizationId: user.organizationId,
    userId: user.id,
    roleKey: user.roleKey,
    bookingId,
    reminderId,
    recipientEmail,
    now: new Date(),
  });
  revalidatePath(`/lunches/${encodeURIComponent(bookingId)}`);
  const notice = result.ok
    ? "The office contact was corrected. The reminder is queued for the next scheduler run; it has not been sent yet."
    : result.error;
  redirect(`/lunches/${encodeURIComponent(bookingId)}?notice=${encodeURIComponent(notice)}`);
}
