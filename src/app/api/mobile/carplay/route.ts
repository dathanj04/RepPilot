import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export async function GET() {
  await connection();
  const user = await getCurrentUser();
  const headers = { "Cache-Control": "private, no-store" };
  if (user.roleKey === "PLATFORM_ADMIN" || user.isDemo) return Response.json({ stops: [] }, { status: 403, headers });
  const day = formatInTimeZone(new Date(), user.timezone, "yyyy-MM-dd");
  const start = fromZonedTime(day + "T00:00:00", user.timezone);
  const next = new Date(day + "T00:00:00Z");
  next.setUTCDate(next.getUTCDate() + 1);
  const end = fromZonedTime(next.toISOString().slice(0,10) + "T00:00:00", user.timezone);
  const route = await prisma.dailyRoute.findFirst({
    where: { organizationId: user.organizationId, userId: user.id, routeDate: { gte: start, lt: end } },
    orderBy: { createdAt: "desc" },
    select: { stops: { orderBy: { position: "asc" }, where: { account: { organizationId: user.organizationId, status: "ACTIVE" } }, take: 12, select: { account: { select: { name: true, street: true, city: true, state: true } } } } },
  });
  const lunches = await prisma.lunchBooking.findMany({
    where: { organizationId: user.organizationId, representativeId: user.id, slotStartsAt: { gte: start, lt: end }, slotEndsAt: { gt: new Date() }, status: "CONFIRMED", account: { organizationId: user.organizationId, isDemo: false } },
    orderBy: { slotStartsAt: "asc" },
    take: 1,
    select: { slotStartsAt: true, account: { select: { name: true } } },
  });
  return Response.json({ lunches: lunches.map(l => ({ name: l.account.name, time: formatInTimeZone(l.slotStartsAt, user.timezone, "h:mm a") })), stops: (route?.stops ?? []).map(({account:a}) => ({ name:a.name, address:[a.street,a.city,a.state].filter(Boolean).join(", ") })) }, { headers });
}
