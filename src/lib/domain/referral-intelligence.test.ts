import {describe,it,expect} from "vitest";
import {referralIntelligence} from "./referral-intelligence";
const now=new Date("2026-11-28T12:00:00Z"), syncedAt=new Date("2026-11-28T10:00:00Z"), updatedAt=new Date("2026-08-01");
const source={id:"crm",provider:"hubspot",status:"connected",lastSyncStatus:"verified",lastSyncAt:syncedAt,updatedAt,credentialCiphertext:"encrypted"};
const mapping={connectionId:"crm",externalOrganizationId:"123",status:"approved",updatedAt};
const snapshot={id:"s",connectionId:"crm",externalOrganizationId:"123",periodStart:new Date("2026-08-01"),periodEnd:syncedAt,syncedAt,syncStatus:"verified",count30:0,count90:12,previousCount30:4,countSinceVisit:null};
const base={now,snapshots:[snapshot],connections:[source],mappings:[mapping]};
describe("referral intelligence",()=>{
 it("distinguishes verified zero from unavailable",()=>{expect(referralIntelligence(base).count30).toBe(0);expect(referralIntelligence({...base,snapshots:[]}).count30).toBeNull();});
 it("withholds stale and mismatched data",()=>{expect(referralIntelligence({...base,now:new Date("2026-11-30")}).status).toBe("Referral data is stale");expect(referralIntelligence({...base,snapshots:[{...snapshot,externalOrganizationId:"999"}]}).count30).toBeNull();});
 it("requires unambiguous approved mappings and a connected source",()=>{expect(referralIntelligence({...base,mappings:[mapping,{...mapping,status:"ambiguous"}]}).count30).toBeNull();expect(referralIntelligence({...base,connections:[{...source,status:"disconnected"}]}).count30).toBeNull();});
 it("does not calculate a trend from an incomplete period",()=>{expect(referralIntelligence({...base,snapshots:[{...snapshot,periodStart:new Date("2026-10-28")}]}).trend).toBeNull();});
});
