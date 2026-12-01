import {it,expect} from "vitest";
import {discoveredRoutePoint,sameRouteLocation} from "./discovered-route-point";
const clinic={name:"New Clinic",street:"100 Main",city:"Plano",state:"TX",zip:"75024",lat:33.2,lng:-96.2};
it("makes a route-only point without an account",()=>{const p=discoveredRoutePoint(clinic)!;expect(p.accountId).toBeNull();expect(p.address).toContain("100 Main");expect(sameRouteLocation(p,{...p,key:"saved",accountId:"saved"})).toBe(true);});
it("rejects invalid coordinates",()=>expect(discoveredRoutePoint({...clinic,lat:100})).toBeNull());
