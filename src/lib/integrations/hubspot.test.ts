import { describe, expect, it, vi } from "vitest";
import { readHubSpotCompanies } from "./hubspot";
const token="test-token-not-a-real-secret";
describe("HubSpot company connector",()=>{
 it("requests company properties only and discards extra response fields",async()=>{
  const request=vi.fn(async(_url: URL | RequestInfo, _options?: RequestInit)=>new Response(JSON.stringify({results:[{id:"123",properties:{name:"Practice",domain:"example.test",patient:"not retained"}},{id:"124",archived:true,properties:{name:"Archived"}}],paging:{next:{after:"123"}}})));
  const result=await readHubSpotCompanies(token,undefined,request as typeof fetch);
  expect(result.companies).toEqual([{id:"123",name:"Practice",domain:"example.test",city:"",state:""}]);
  expect(result.next).toBe("123");
  expect(String(request.mock.calls[0]?.[0])).toContain("crm/v3/objects/companies");
 });
 it("rejects unsafe cursor and invalid token before calling provider",async()=>{
  const request=vi.fn();
  await expect(readHubSpotCompanies(token,"https://evil.test",request)).rejects.toThrow();
  await expect(readHubSpotCompanies("bad",undefined,request)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
 });
 it("does not expose provider error payload",async()=>{
  const request=vi.fn(async()=>new Response("secret provider payload",{status:403}));
  await expect(readHubSpotCompanies(token,undefined,request as typeof fetch)).rejects.toThrow("HubSpot company access could not be verified.");
 });
});
