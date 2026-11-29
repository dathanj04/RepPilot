import "server-only";
import { tomtomMapsKey, googleMapsServerKey } from "../maps-config";
import * as google from "./google";
import * as tomtom from "./tomtom";
import { placesInArea } from "./search-area";
export const geocodeAddress: typeof google.geocodeAddress = (...args) => (tomtomMapsKey() ? tomtom : google).geocodeAddress(...args);
export const searchPlaces: typeof google.searchPlaces = async (input, fetchImpl) => {
  if (!tomtomMapsKey()) return google.searchPlaces(input, fetchImpl);
  const primary = await tomtom.searchPlaces(input, fetchImpl);
  if (primary.status === "ok" && primary.value.length > 0) return primary;
  if (!googleMapsServerKey()) return primary;
  const secondary = await google.searchPlaces(input, fetchImpl);
  if (secondary.status === "ok") {
    const visible = placesInArea(secondary.value, input.area);
    if (visible.length) return {status:"ok",value:visible};
  }
  return primary.status !== "ok" ? primary : secondary.status === "ok" ? primary : secondary;
};
export const computeDrive: typeof google.computeDrive = (...args) => (tomtomMapsKey() ? tomtom : google).computeDrive(...args);
