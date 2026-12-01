import {routePointSchema,type RoutePoint} from "./route-planning";
import type {PlaceCandidate} from "../maps/provider";
export function discoveredRoutePoint(place:PlaceCandidate):RoutePoint|null{
 const parsed=routePointSchema.safeParse({key:"place:"+place.lat.toFixed(6)+":"+place.lng.toFixed(6)+":"+place.name.trim().toLowerCase().slice(0,55),accountId:null,name:place.name,address:[place.street,place.city,place.state,place.zip].filter(Boolean).join(", "),lat:place.lat,lng:place.lng});
 return parsed.success?parsed.data:null;
}
export function sameRouteLocation(a:RoutePoint,b:RoutePoint){
 return a.key===b.key||!!(a.accountId&&a.accountId===b.accountId)||(a.name.trim().toLowerCase()===b.name.trim().toLowerCase()&&Math.abs(a.lat-b.lat)<0.0002&&Math.abs(a.lng-b.lng)<0.0002);
}
