import {insideLasso,type MapPoint} from "../maps/lasso";
import type {PlaceCandidate} from "../maps/provider";
import {discoveredRoutePoint,sameRouteLocation} from "./discovered-route-point";
import {routePointSchema,type RoutePoint} from "./route-planning";
type SavedPin=Omit<PlaceCandidate,"lat"|"lng">&{id:string;lat:number|null;lng:number|null};
export const lassoStorageKey=(userId:string,token:string)=>"reppilot-lasso-v1:"+userId+":"+token;
export function selectLassoPoints(polygon:MapPoint[],saved:SavedPin[],discovered:PlaceCandidate[],scope:"all"|"saved"|"discovered"):RoutePoint[]{
 const out:RoutePoint[]=[];
 const add=(p:RoutePoint)=>{if(insideLasso(p,polygon)&&!out.some(o=>sameRouteLocation(o,p)))out.push(p);};
 if(scope!=="discovered")for(const pin of saved){
 const p=routePointSchema.safeParse({key:pin.id,accountId:pin.id,name:pin.name,address:[pin.street,pin.city,pin.state,pin.zip].join(", "),lat:pin.lat,lng:pin.lng});
 if(p.success)add(p.data);
 }
 if(scope!=="saved")for(const place of discovered){const p=discoveredRoutePoint(place);if(p)add(p);}
 return out;
}
