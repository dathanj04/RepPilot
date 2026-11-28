import { describe, expect, it, vi } from "vitest";
import { readSalesforceAccounts,salesforceInstance } from "./salesforce";
describe("Salesforce connector",()=>{
 it("rejects untrusted origins",()=>{
  for(const value of ["http://example.salesforce.com","https://salesforce.com.evil.test","https://user@example.salesforce.com","https://example.salesforce.com/path"])expect(()=>salesforceInstance(value)).toThrow();
 });
 it("requests only configured account fields",async()=>{
  const request=vi.fn(async(_url:URL|RequestInfo,_options?:RequestInit)=>new Response(JSON.stringify({done:true,records:[{Id:"001000000000001AAA",Name:"Example clinic",BillingCity:"Frisco",extra:"discard"}]})));
  const result=await readSalesforceAccounts({instance:"https://example.my.salesforce.com",accessToken:"example-token"},undefined,request as typeof fetch);
  expect(result.accounts).toEqual([{id:"001000000000001AAA",name:"Example clinic",city:"Frisco",state:"",website:""}]);
  expect(new URL(String(request.mock.calls[0][0])).searchParams.get("q")).toBe("SELECT Id, Name, BillingCity, BillingState, Website FROM Account ORDER BY Id");
 });
 it("blocks external pagination URLs",async()=>{
  const request=vi.fn();
  await expect(readSalesforceAccounts({instance:"https://example.my.salesforce.com",accessToken:"example-token"},"https://evil.test",request)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
 });
});
