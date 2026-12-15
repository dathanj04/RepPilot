import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { connection } from "next/server";
import { requireAppUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { RoutePlanner } from "@/components/route/route-planner";
import { googleMapsBrowserKey, googleRoutesConfigured } from "@/lib/maps-config";
import { parseRouteSettings } from "@/lib/maps/route-settings";
import { PageFrame } from "@/components/ui/page";

export const instant = false;
export const metadata = { title: "Route" };

export default async function RoutePage({ searchParams }: { searchParams: Promise<{ add?: string | string[] }> }) {
  await connection();
  const user = await requireAppUser();
  const { add } = await searchParams;
  const requestedIds = typeof add === "string" && add.length <= 1200 ? [...new Set(add.split(","))].slice(0, 12) : [];
  const [routes, offices] = await Promise.all([
    prisma.dailyRoute.findMany({
      where: { organizationId: user.organizationId, userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { stops: { include: { account: true }, orderBy: { position: "asc" } } },
    }),
    prisma.account.findMany({
      where: { organizationId: user.organizationId, status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, latitude: true, longitude: true, street: true, city: true, state: true, zip: true },
    }),
  ]);

  const day = formatInTimeZone(new Date(), user.timezone, "yyyy-MM-dd");
  const start = fromZonedTime(day + "T00:00:00", user.timezone);
  const today = routes.find(route => route.routeDate >= start && formatInTimeZone(route.routeDate, user.timezone, "yyyy-MM-dd") === day);
  const initialIds = [...new Set([...(today?.stops.map(stop => stop.accountId) ?? []), ...requestedIds])].filter(id => offices.some(office => office.id === id)).slice(0, 12);
  return (
    <PageFrame
      title="Routes"
      subtitle={
        googleRoutesConfigured()
          ? "Suggest stops from your records, then check drive time. A duration appears only after Google Routes returns one. Confirmed lunch times are not reordered."
          : "Suggest stops from your records and open them in Google Maps. Drive time stays blank until a server Google Maps key with the Routes API is set."
      }
    >
      <RoutePlanner
        key={initialIds.join(",")}
        initialAccountIds={initialIds}
        googleMapsKey={googleMapsBrowserKey()}
        offices={offices.map((office) => ({ id: office.id, name: office.name, lat: office.latitude, lng: office.longitude, address: [office.street, office.city, office.state, office.zip].filter(Boolean).join(", ") }))}
        savedRoutes={routes.map(route => ({ id: route.id, createdAt: route.createdAt.toISOString(), summary: route.summary, settings: parseRouteSettings(route.settings), stops: route.stops.map(stop => ({ accountId: stop.accountId, name: stop.account.name, reason: stop.reason })) }))}
      />
    </PageFrame>
  );
}
