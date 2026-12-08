import { connection } from "next/server";
import { requireAppUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { RoutePlanner } from "@/components/route/route-planner";
import { googleMapsBrowserKey, googleRoutesConfigured } from "@/lib/maps-config";
import { parseRouteSettings } from "@/lib/maps/route-settings";
import { PageFrame } from "@/components/ui/page";

export const instant = false;
export const metadata = { title: "Route" };

export default async function RoutePage() {
  await connection();
  const user = await requireAppUser();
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
        googleMapsKey={googleMapsBrowserKey()}
        offices={offices.map((office) => ({ id: office.id, name: office.name, lat: office.latitude, lng: office.longitude, address: [office.street, office.city, office.state, office.zip].filter(Boolean).join(", ") }))}
        savedRoutes={routes.map(route => ({ id: route.id, createdAt: route.createdAt.toISOString(), summary: route.summary, settings: parseRouteSettings(route.settings), stops: route.stops.map(stop => ({ accountId: stop.accountId, name: stop.account.name, reason: stop.reason })) }))}
      />
    </PageFrame>
  );
}
