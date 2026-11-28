import { requireBusinessUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createLunchCalendarIcs } from "@/lib/domain/lunch-calendar";
import { canEditTeamRecords } from "@/lib/permissions";

import { connection } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();
  const user = await requireBusinessUser();
  const { id } = await params;
  const booking = await prisma.lunchBooking.findFirst({
    where: {
      id,
      organizationId: user.organizationId,
      ...(!canEditTeamRecords(user.roleKey) ? { representativeId: user.id } : {}),
      status: { in: ["SCHEDULED", "CONFIRMED"] },
    },
    include: { account: true },
  });
  if (!booking) {
    return Response.json({ error: "No approved lunch is available for calendar export." }, { status: 404 });
  }

  const location = [booking.account.street, booking.account.city, booking.account.state, booking.account.zip]
    .filter(Boolean).join(", ");

  const file = createLunchCalendarIcs({
    id: booking.id,
    officeName: booking.account.name,
    purpose: booking.purpose,
    startsAt: booking.slotStartsAt,
    endsAt: booking.slotEndsAt,
    updatedAt: booking.updatedAt,
    location,
    attendeeCount: booking.confirmedAttendees ?? booking.expectedAttendees,
    confirmed: booking.status === "CONFIRMED",
  });

  return new Response(file, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="reppilot-lunch-${booking.id}.ics"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
