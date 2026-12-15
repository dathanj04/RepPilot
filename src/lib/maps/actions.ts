"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { consumeSharedRateLimit } from "@/lib/domain/rate-limit-store";
import { appointmentTravelWarnings, formatDriveDuration } from "@/lib/maps/provider";
import { computeDrive, searchPlaces, geocodeAddress } from "@/lib/maps/google";
import { findDuplicateAccount } from "@/lib/services/accounts";
import * as tomtom from "./tomtom";
import { placesInArea, validSearchArea, type SearchArea } from "./search-area";
import { googleMapsServerKey, tomtomMapsKey } from "@/lib/maps-config";

const TRAVEL_BUFFER_MINUTES = 10;

function validPoint(point: { lat: number; lng: number } | null) {
  if (!point) return null;
  if (!Number.isFinite(point.lat) || point.lat < -90 || point.lat > 90) return null;
  if (!Number.isFinite(point.lng) || point.lng < -180 || point.lng > 180) return null;
  return point;
}

async function recordMapsCall(input: { organizationId: string; actorId: string; action: string; status: string; resultCount?: number }) {
  await prisma.auditLog.create({
    data: {
      organizationId: input.organizationId,
      actorId: input.actorId,
      action: input.action,
      entityType: "MapApi",
      entityId: input.action,
      metadata: {
        status: input.status,
        resultCount: input.resultCount ?? null,
      },
    },
  });
}

export async function searchPlacesAction(query: string, bias: { lat: number; lng: number } | null, area?: SearchArea | null) {
  const user = await getCurrentUser();
  const text = query.trim();
  if (area && !validSearchArea(area)) return { configured: true, places: [], message: "Move or zoom the map to select a valid search area." };
  if (text.length < 3 || text.length > 120) {
    return { configured: Boolean(tomtomMapsKey() || googleMapsServerKey()), places: [], message: "Enter at least 3 characters, such as a specialty and city." };
  }
  if (!tomtomMapsKey() && !googleMapsServerKey()) {
    return {
      configured: false,
      places: [],
      message: "Configure TomTom or Google Places. No sample offices were added.",
    };
  }
  const limit = await consumeSharedRateLimit(prisma, `maps:places:${user.id}`, 20, 10 * 60_000);
  if (!limit.ok) {
    return { configured: true, places: [], message: "Places search is paused for a few minutes so this organization does not burn the map quota." };
  }
  const searchCenter = validSearchArea(area) ? { lat: (area.north + area.south) / 2, lng: (area.east + area.west) / 2 } : validPoint(bias);
  const result = tomtomMapsKey() ? await tomtom.searchPlaces({ query: text, bias: searchCenter, area }) : await searchPlaces({ query: text, bias: searchCenter });
  if (result.status !== "ok") {
    await recordMapsCall({
      organizationId: user.organizationId,
      actorId: user.id,
      action: "maps.places",
      status: result.status,
      resultCount: 0,
    });
    return {
      configured: true,
      places: [],
      message: result.status === "error" ? result.message : "Places search did not return offices.",
    };
  }
  await recordMapsCall({
    organizationId: user.organizationId,
    actorId: user.id,
    action: "maps.places",
    status: "ok",
    resultCount: result.value.length,
  });
  if (result.value.length === 0) {
    return { configured: true, places: [], message: "Places search returned no office with a complete street address. Nothing was invented." };
  }
  return { configured: true, places: placesInArea(result.value, area), message: "These results are not saved until you add an office." };
}

export async function addDiscoveredAccountAction(formData: FormData) {
  const user = await getCurrentUser();
  const data = {
    name: String(formData.get("name") || "").trim(),
    specialty: String(formData.get("specialty") || "").trim(),
    street: String(formData.get("street") || "").trim(),
    city: String(formData.get("city") || "").trim(),
    state: String(formData.get("state") || "").trim(),
    zip: String(formData.get("zip") || "").trim(),
    latitude: Number(formData.get("latitude")),
    longitude: Number(formData.get("longitude")),
  };
  if (!data.name || !data.specialty || !data.street || !data.city || !data.state || !data.zip) {
    return { error: "Name, specialty, and a complete address are required." };
  }
  if (!Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) {
    return { error: "This place did not include coordinates, so it was not added." };
  }
  const duplicate = await findDuplicateAccount(prisma, {
    organizationId: user.organizationId,
    name: data.name,
    street: data.street,
    zip: data.zip,
  });
  if (duplicate) return { error: "An office with this name and address is already in your organization.", accountId: duplicate.id };
  const account = await prisma.account.create({
    data: {
      organizationId: user.organizationId,
      name: data.name,
      officeType: "Clinic",
      specialty: data.specialty,
      street: data.street,
      city: data.city,
      state: data.state,
      zip: data.zip,
      latitude: data.latitude,
      longitude: data.longitude,
      status: "ACTIVE",
    },
  });
  await prisma.accountAssignment.create({
    data: { organizationId: user.organizationId, accountId: account.id, userId: user.id },
  });
  await prisma.auditLog.create({
    data: {
      organizationId: user.organizationId,
      actorId: user.id,
      action: "account.created",
      entityType: "Account",
      entityId: account.id,
      metadata: { name: data.name, source: "places" },
    },
  });
  revalidatePath("/map");
  revalidatePath("/accounts");
  return { accountId: account.id };
}

export async function resolveRouteAddressAction(address: string) {
  const user = await getCurrentUser();
  const text = address.trim();
  if (text.length < 8 || text.length > 250) return { point: null, message: "Enter a complete street address." };
  const limit = await consumeSharedRateLimit(prisma, `maps:route-address:${user.id}`, 20, 10 * 60_000);
  if (!limit.ok) return { point: null, message: "Address lookup is temporarily paused." };
  const google = await geocodeAddress(text);
  const result = google.status !== "ok" && tomtomMapsKey() ? await tomtom.geocodeAddress(text) : google;
  return result.status === "ok" ? { point: result.value, message: "" } : { point: null, message: "Address could not be located. Check the street, city, state and ZIP." };
}

export async function computeDriveAction(input: { origin: { lat: number; lng: number } | null; destination?: { lat: number; lng: number } | null; accountIds: string[]; optimize?: boolean }) {
  const user = await getCurrentUser();
  const ids = input.accountIds.filter((id, index) => input.accountIds.indexOf(id) === index);
  if (ids.length > 12) return { configured: Boolean(googleMapsServerKey() || tomtomMapsKey()), plan: null, warnings: [] as string[], message: "Drive calculations support up to 12 offices. Remove stops before calculating." };
  if (ids.length === 0) return { configured: false, plan: null, warnings: [] as string[], message: "Add at least one office." };
  const [accounts, lunches] = await Promise.all([
    prisma.account.findMany({ where: { organizationId: user.organizationId, id: { in: ids } } }),
    prisma.lunchBooking.findMany({
      where: {
        organizationId: user.organizationId,
        representativeId: user.id,
        accountId: { in: ids },
        status: { notIn: ["CANCELED", "COMPLETED"] },
        slotStartsAt: { gte: new Date() },
      },
      orderBy: { slotStartsAt: "asc" },
    }),
  ]);
  if (accounts.length !== ids.length) {
    return { configured: false, plan: null, warnings: [], message: "One of those offices is outside your organization." };
  }
  const byId = new Map(accounts.map((account) => [account.id, account]));
  let ordered = ids.map((id) => byId.get(id)!);
  const missing = ordered.filter((account) => account.latitude == null || account.longitude == null);
  const nextLunch = new Map<string, Date>();
  for (const lunch of lunches) {
    if (!nextLunch.has(lunch.accountId)) nextLunch.set(lunch.accountId, lunch.slotStartsAt);
  }
  let timed = ordered.map((account) => ({
    name: account.name,
    location: account.latitude != null && account.longitude != null ? { lat: account.latitude, lng: account.longitude } : null,
    fixedAt: nextLunch.get(account.id)?.toISOString() ?? null,
  }));
  if (missing.length > 0) {
    return {
      configured: Boolean(googleMapsServerKey() || tomtomMapsKey()),
      plan: null,
      warnings: appointmentTravelWarnings({ stops: timed, legs: null, bufferMinutes: TRAVEL_BUFFER_MINUTES }),
      message: `${missing.map((account) => account.name).join(", ")} still need coordinates. Drive time was not estimated.`,
    };
  }
  const origin = validPoint(input.origin);
  const destination = validPoint(input.destination ?? null);
  if ((input.origin && !origin) || (input.destination && !destination)) return { configured: false, plan: null, warnings: [], message: "Invalid route endpoint coordinates." };
  if (input.optimize && !origin) return { configured: Boolean(googleMapsServerKey() || tomtomMapsKey()), plan: null, warnings: [], message: "Allow location access to optimize from your current position." };
  if (input.optimize && lunches.length > 0) return { configured: Boolean(googleMapsServerKey() || tomtomMapsKey()), plan: null, warnings: [], message: "A selected office has an upcoming lunch booking. Automatic reordering is disabled to protect appointments; calculate the route in your chosen order instead." };
  if (input.optimize && ids.length < (destination ? 2 : 3)) return { configured: Boolean(googleMapsServerKey() || tomtomMapsKey()), plan: null, warnings: [], message: "Add at least two offices with a separate destination, or three with the final office fixed." };
  const points = [
    ...(origin ? [origin] : []),
    ...ordered.flatMap((account) => {
      const point = validPoint(account.latitude != null && account.longitude != null ? { lat: account.latitude, lng: account.longitude } : null);
      return point ? [point] : [];
    }),
    ...(destination ? [destination] : []),
  ];
  if (points.length < 2) {
    return {
      configured: Boolean(googleMapsServerKey() || tomtomMapsKey()),
      plan: null,
      warnings: [],
      message: "Share your location or add a second office before asking for drive time.",
    };
  }
  if (!googleMapsServerKey() && !tomtomMapsKey()) {
    return {
      configured: false,
      plan: null,
      warnings: appointmentTravelWarnings({ stops: timed, legs: null, bufferMinutes: TRAVEL_BUFFER_MINUTES }),
      message: "No routing provider is configured. No drive time is shown.",
    };
  }
  const limit = await consumeSharedRateLimit(prisma, `maps:routes:${user.id}`, 30, 10 * 60_000);
  if (!limit.ok) {
    return { configured: true, plan: null, warnings: [], message: "Drive-time checks are paused for a few minutes." };
  }
  let result = await computeDrive(points, fetch, Boolean(input.optimize));
  let provider = "Google";
  if (result.status !== "ok" && tomtomMapsKey() && !input.optimize) {
    result = await tomtom.computeDrive(points);
    provider = "TomTom";
  }
  await recordMapsCall({
    organizationId: user.organizationId,
    actorId: user.id,
    action: "maps.routes",
    status: result.status,
  }).catch(() => { /* Audit logging must not hide a completed route calculation. */ });
  if (result.status !== "ok") {
    return {
      configured: true,
      plan: null,
      warnings: appointmentTravelWarnings({ stops: timed, legs: null, bufferMinutes: TRAVEL_BUFFER_MINUTES }),
      message: result.status === "error" ? result.message : "Routes did not return a drive time.",
    };
  }
  if (input.optimize) {
    const indices = result.value.optimizedOrder;
    const count = ordered.length - (destination ? 0 : 1);
    if (!indices || indices.length !== count || new Set(indices).size !== count || indices.some(index => index < 0 || index >= count)) return { configured: true, plan: null, warnings: [], message: "Google did not return a valid optimized order. Your stops were not changed." };
    const previous = ordered;
    const previousTimed = timed;
    ordered = [...indices.map(index => previous[index]!), ...(destination ? [] : [previous[count]!])];
    timed = [...indices.map(index => previousTimed[index]!), ...(destination ? [] : [previousTimed[count]!])];
  }
  const originOffset = origin ? 1 : 0;
  const betweenStops = result.value.legs.slice(originOffset);
  const labels = [...(origin ? ["Start"] : []), ...ordered.map(account => account.name), ...(destination ? ["Finish"] : [])];
  const legs = result.value.legs.map((leg, index) => ({
    from: labels[index] ?? "Stop",
    to: labels[index + 1] ?? "Stop",
    distanceMeters: leg.distanceMeters,
    durationSeconds: leg.durationSeconds,
  }));
  return {
    configured: true,
    plan: {
      source: result.value.source,
      durationSeconds: result.value.durationSeconds,
      distanceMeters: result.value.distanceMeters,
      trafficApplied: result.value.trafficApplied,
      summary: formatDriveDuration(result.value.durationSeconds),
      encodedPolyline: result.value.encodedPolyline ?? null,
      orderedAccountIds: ordered.map(account => account.id),
      legs,
    },
    warnings: appointmentTravelWarnings({ stops: timed, legs: betweenStops, bufferMinutes: TRAVEL_BUFFER_MINUTES }),
    message: input.optimize ? "Google optimized office stops for road travel while preserving the selected destination." : result.value.trafficApplied
      ? `Drive time is from ${provider} and includes current traffic.`
      : `Drive time is from ${provider}. No traffic delay was reported.`,
  };
}
