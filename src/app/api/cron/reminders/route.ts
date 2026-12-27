import { prisma } from "@/lib/db";
import { processDueReminders } from "@/lib/services/reminders";
import { deliverEmail } from "@/lib/email/send";
import { renderReminderEmail } from "@/lib/email/templates";
import { appUrl } from "@/lib/permissions";
import { isSchedulerAuthorized, summarizeReminderRun } from "@/lib/domain/reminder-scheduler";
import { logEvent } from "@/lib/logger";

export async function POST(request: Request) {
  return run(request);
}

export async function GET(request: Request) {
  return run(request);
}

async function run(request: Request) {
  if (!isSchedulerAuthorized(request.headers.get("authorization"), [
    process.env.SCHEDULER_SECRET,
    process.env.CRON_SECRET,
  ])) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const results = await processDueReminders(prisma, new Date(), {
      appUrl: appUrl(),
      render: renderReminderEmail,
      send: deliverEmail,
    });
    const summary = summarizeReminderRun(results);
    logEvent(summary.failed ? "error" : "info", "reminder.scheduler_run", summary);
    return Response.json(summary, { status: summary.failed ? 503 : 200 });
  } catch {
    logEvent("error", "reminder.scheduler_failed", {});
    return Response.json({ error: "Reminder processing failed" }, { status: 503 });
  }
}
