import {it,expect} from "vitest";
import {selectLassoPoints} from "./lasso-route";
const polygon=[{lat:32,lng:-97},{lat:34,lng:-97},{lat:34,lng:-95},{lat:32,lng:-95}];
const clinic={name:"Clinic",street:"100 Main",city:"Plano",state:"TX",zip:"75024",lat:33,lng:-96};
const saved={...clinic,id:"saved"};
it("selects unsaved clinics with no accounts",()=>expect(selectLassoPoints(polygon,[],[clinic],"all").map(p=>p.accountId)).toEqual([null]));
it("deduplicates mixed clinics and prefers saved records",()=>expect(selectLassoPoints(polygon,[saved],[clinic,{...clinic,name:"New Clinic",lat:33.1}],"all").map(p=>p.accountId)).toEqual(["saved",null]));
it("supports search-only and saved-only selection",()=>{expect(selectLassoPoints(polygon,[saved],[clinic],"discovered")[0].accountId).toBeNull();expect(selectLassoPoints(polygon,[saved],[clinic],"saved")[0].accountId).toBe("saved");});
it("excludes clinics outside the drawn area",()=>expect(selectLassoPoints(polygon,[],[{...clinic,lat:40}],"all")).toEqual([]));
