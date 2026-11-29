import "server-only";
import { optimizedPointOrder } from "./lasso";
import { tomtomMapsKey } from "../maps-config";
import type { MapsCallResult } from "./google";
import type { DrivePlan, PlaceCandidate } from "./provider";
import { discoveryQueries, discoveryKey } from "./discovery";
import { placesInArea, validSearchArea, type SearchArea } from "./search-area";
import type { LatLng } from "../domain/distance";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
type Result = { contacts?: unknown; openingHours?: unknown; poiTypes?: unknown; type?: string; title?: string; position?: { coordinates?: number[] }; address?: { houseNumber?: string; street?: string; municipality?: string; countrySubdivisionCodeIso?: string; postalCode?: string; countryCodeIso2?: string } };
function point(result: Result): LatLng | null {
  const [lng, lat] = result.position?.coordinates ?? [];
  return typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
function preview(result:Result):NonNullable<PlaceCandidate["preview"]>{
 const objects=(value:unknown)=>Array.isArray(value)?value.filter((x):x is Record<string,unknown>=>!!x&&typeof x==="object").slice(0,30):[];
 const strings=(value:unknown)=>Array.isArray(value)?value.filter((x):x is string=>typeof x==="string").map(x=>x.trim()).filter(x=>x.length>0&&x.length<=500).slice(0,10):[];
 const contacts=objects(result.contacts);
 const phones=[...new Set(contacts.flatMap(c=>strings(c.phones)))].filter(p=>/^[+0-9().\s-]{7,40}$/.test(p)).slice(0,5);
 const websites=[...new Set(contacts.flatMap(c=>strings(c.websites)))].flatMap(w=>{try{const u=new URL(w);return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password?[u.href]:[];}catch{return [];}}).slice(0,5);
 const categories=objects(result.poiTypes).flatMap(c=>typeof c.name==="string"?[c.name.slice(0,100)]:[]).slice(0,8);
 const hours=objects(result.openingHours).flatMap(h=>typeof h.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(h.date)?[{date:h.date,ranges:objects(h.timeRanges).flatMap(t=>typeof t.start==="string"&&typeof t.end==="string"&&/^\d{2}:\d{2}$/.test(t.start)&&/^\d{2}:\d{2}$/.test(t.end)?[t.start+"–"+t.end]:[])}]:[]).filter(h=>h.ranges.length).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,7);
 return {source:"TomTom",phones,websites,categories,hours};
}
export function parseTomtomPlaces(body: unknown): PlaceCandidate[] {
  const results = (body as { results?: Result[] } | null)?.results;
  if (!Array.isArray(results)) return [];
  const candidates = results.flatMap(result => {
    if (!result || result.type !== "poi") return [];
    const p = point(result), a = result.address;
    if (!p || !a || a.countryCodeIso2 !== "US" || !result.title || !a.houseNumber || !a.street || !a.municipality || !a.postalCode || !a.countrySubdivisionCodeIso) return [];
    const state = a.countrySubdivisionCodeIso.replace(/^US-/, "");
    if (!/^[A-Z]{2}$/.test(state)) return [];
    return [{ name: result.title, street: `${a.houseNumber} ${a.street}`, city: a.municipality, state, zip: a.postalCode, ...p, preview:preview(result) }];
  });
  return [...new Map(candidates.map(place => [discoveryKey(place), place])).values()].slice(0, 100);
}
type Summary = { lengthInMeters?: number; travelTimeInSeconds?: number; trafficDelayInSeconds?: number };
export function parseTomtomDrive(body: unknown): DrivePlan | null {
  const route = (body as { routes?: { summary?: Summary; legs?: { summary?: Summary }[] }[] } | null)?.routes?.[0];
  const valid = (s?: Summary) => s && typeof s.lengthInMeters === "number" && Number.isFinite(s.lengthInMeters) && s.lengthInMeters >= 0 && typeof s.travelTimeInSeconds === "number" && Number.isFinite(s.travelTimeInSeconds) && s.travelTimeInSeconds >= 0;
  if (!route || !valid(route.summary) || !Array.isArray(route.legs) || !route.legs.length || !route.legs.every(l => valid(l.summary))) return null;
  return { source: "tomtom_routes", distanceMeters: route.summary!.lengthInMeters!, durationSeconds: route.summary!.travelTimeInSeconds!, trafficApplied: (route.summary!.trafficDelayInSeconds ?? 0) > 0, legs: route.legs.map(l => ({ distanceMeters: l.summary!.lengthInMeters!, durationSeconds: l.summary!.travelTimeInSeconds! })) };
}
async function call(path: string, version: string, fetchImpl: FetchLike, body?: object, attributes?: string): Promise<MapsCallResult<unknown>> {
  const key = tomtomMapsKey();
  if (!key) return { status: "not_configured" };
  try {
    const response = await fetchImpl(`https://api.tomtom.com/${path}`, { method: body ? "POST" : "GET", cache: "no-store", signal: AbortSignal.timeout(12000), headers: {
      "TomTom-Api-Key": key, "TomTom-Api-Version": version,
      // Fixed application origin; never forward a user-provided referrer.
      Referer: "https://reppilot.app/", Origin: "https://reppilot.app",
      ...(attributes ? { Attributes: attributes } : {}), ...(body ? { "Content-Type": "application/json" } : {}),
    }, ...(body ? { body: JSON.stringify(body) } : {}) });
    if (!response.ok) return { status: "error", message: response.status === 429 ? "TomTom's usage limit was reached. Please try again later." : `TomTom rejected the request (${response.status}). Check API access and domain settings.` };
    return { status: "ok", value: await response.json() };
  } catch { return { status: "error", message: "TomTom could not be reached. Please try again." }; }
}
export async function geocodeAddress(address: string, fetchImpl: FetchLike = fetch): Promise<MapsCallResult<LatLng>> {
  const query = new URLSearchParams({ query: address, types: "address", maxResults: "1", countryCodesIso2: "US" });
  const result = await call(`maps/orbis/places/geocode?${query}`, "2", fetchImpl, undefined, "results(type,position)");
  if (result.status !== "ok") return result;
  const first = (result.value as { results?: Result[] })?.results?.[0];
  const location = first?.type === "address" ? point(first) : null;
  return location ? { status: "ok", value: location } : { status: "not_found" };
}
export async function searchPlaces(input: { query: string; bias: LatLng | null; area?: SearchArea | null }, fetchImpl: FetchLike = fetch): Promise<MapsCallResult<PlaceCandidate[]>> {
  const queries = discoveryQueries(input.query);
  const lookup = async (query: string) => {
    const result = await call("maps/orbis/places/discover", "3", fetchImpl, { query, maxResults: 100, filters: { types: ["poi"], countryCodesIso2: ["US"], ...(validSearchArea(input.area) ? { geometry: { type: "rectangle", coordinates: [input.area.west, input.area.south, input.area.east, input.area.north] } } : {}) }, ...(input.bias ? { origin: { type: "point", coordinates: [input.bias.lng, input.bias.lat] }, preferences: { geometry: { type: "point", coordinates: [input.bias.lng, input.bias.lat] } } } : {}) }, "results(type,title,position,address,contacts,openingHours,poiTypes)");
    return result.status === "ok" ? { status: "ok" as const, value: placesInArea(parseTomtomPlaces(result.value), input.area) } : result;
  };
  const first = await lookup(queries[0]);
  if (first.status !== "ok" || first.value.length > 0 || queries.length === 1) return first;
  // Retry only empty successful searches; keep the viewport and avoid retrying provider errors.
  const alternatives = await Promise.all(queries.slice(1).map(lookup));
  const offices = new Map<string, PlaceCandidate>();
  for (const result of alternatives) {
    if (result.status === "ok") for (const place of result.value) {
      const key = discoveryKey(place);
      if (!offices.has(key)) offices.set(key, place);
    }
  }
  if (offices.size) return {status:"ok",value:[...offices.values()].slice(0,100)};
  return alternatives.find(result=>result.status!=="ok") ?? first;
}
export async function computeDrive(points: LatLng[], fetchImpl: FetchLike = fetch): Promise<MapsCallResult<DrivePlan>> {
  if (points.length < 2 || points.length > 50 || points.some(p => !Number.isFinite(p.lat) || !Number.isFinite(p.lng) || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180)) return { status: "error", message: "Choose a start and 1–49 valid stops." };
  const locations = points.map(p => `${p.lat},${p.lng}`).join(":");
  const result = await call(`maps/orbis/routing/calculateRoute/${locations}/json?traffic=live&travelMode=car&routeType=fast`, "2", fetchImpl);
  if (result.status !== "ok") return result;
  const plan = parseTomtomDrive(result.value);
  return plan && plan.legs.length === points.length - 1 ? { status: "ok", value: plan } : { status: "error", message: "TomTom did not return a complete route. No driving time was estimated." };
}

/** Classic Routing v1 supports best-order optimization; Orbis calculateRoute no longer does. */
export async function optimizeDrive(points: LatLng[], fetchImpl: FetchLike = fetch): Promise<MapsCallResult<{ plan: DrivePlan; order: number[] }>> {
  if (points.length < 2 || points.length > 13 || points.some(p => !Number.isFinite(p.lat) || !Number.isFinite(p.lng) || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180)) return { status: "error", message: "Select 2–12 saved accounts with valid map locations." };
  const key = tomtomMapsKey();
  if (!key) return { status: "not_configured" };
  const query = new URLSearchParams({ key, computeBestOrder: "true", traffic: "true", routeType: "fastest", routeRepresentation: "summaryOnly", travelMode: "car" });
  try {
    const response = await fetchImpl(`https://api.tomtom.com/routing/1/calculateRoute/${points.map(p => `${p.lat},${p.lng}`).join(":")}/json?${query}`, { cache: "no-store", signal: AbortSignal.timeout(20000), headers: { Referer: "https://reppilot.app/", Origin: "https://reppilot.app" } });
    if (!response.ok) return { status: "error", message: response.status === 429 ? "TomTom's usage limit was reached. Try again later." : `TomTom could not optimize this route (${response.status}). Check Routing API access.` };
    const body: unknown = await response.json();
    const order = optimizedPointOrder(body, points.length);
    const plan = parseTomtomDrive(body);
    return order && plan && plan.legs.length === points.length - 1 ? { status: "ok", value: { order, plan } } : { status: "error", message: "TomTom returned an incomplete route. Your stop order has not changed." };
  } catch { return { status: "error", message: "TomTom could not be reached. Your stop order has not changed." }; }
}
