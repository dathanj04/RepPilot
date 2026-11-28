import { describe, expect, it, vi } from "vitest";
import { readSalesforceAccounts,readSalesforcePractice,salesforceInstance } from "./salesforce";
describe("Salesforce connector",()=>{
 it("rejects untrusted origins",()=>{
  for(const value of ["http://example.salesforce.com","https://salesforce.com.evil.test","https://user@example.salesforce.com","https://example.salesforce.com/path"])expect(()=>salesforceInstance(value)).toThrow();
 });
 it("requests only configured account fields",async()=>{
  const request=vi.fn(async(_url:URL|RequestInfo,_options?:RequestInit)=>new Response(JSON.stringify({done:true,records:[{Id:"001000000000001AAA",Name:"Example clinic",BillingCity:"Frisco",IsPersonAccount:false,extra:"discard"}]})));
  const result=await readSalesforceAccounts({instance:"https://example.my.salesforce.com",accessToken:"example-token"},undefined,request as typeof fetch);
  expect(result.accounts).toEqual([{id:"001000000000001AAA",name:"Example clinic",city:"Frisco",state:"",website:""}]);
  expect(new URL(String(request.mock.calls[0][0])).searchParams.get("q")).toBe("SELECT Id, Name, BillingCity, BillingState, Website, IsPersonAccount FROM Account WHERE IsPersonAccount = false ORDER BY Id");
 });
 it("blocks external pagination URLs",async()=>{
  const request=vi.fn();
  await expect(readSalesforceAccounts({instance:"https://example.my.salesforce.com",accessToken:"example-token"},"https://evil.test",request)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
 });
});

describe("Salesforce reviewed import",()=>{
 const credential={instance:"https://example.my.salesforce.com",accessToken:"example-token"};
 const id="001000000000001AAA";
 const response=(person:boolean|undefined)=>vi.fn(async()=>new Response(JSON.stringify({done:true,records:[{Id:id,Name:"Example practice",IsPersonAccount:person,BillingStreet:"100 Main St",BillingCity:"Frisco",BillingState:"TX",BillingPostalCode:"75034"}]})));
 it("rejects person accounts and missing business verification",async()=>{
  for(const person of [true,undefined])await expect(readSalesforcePractice(credential,id,response(person) as typeof fetch)).rejects.toThrow("Only verified business accounts");
 });
 it("returns only verified business address fields",async()=>{
  expect(await readSalesforcePractice(credential,id,response(false) as typeof fetch)).toEqual({id,name:"Example practice",street:"100 Main St",city:"Frisco",state:"TX",zip:"75034"});
 });
 it("rejects malformed ids before making requests",async()=>{
  const request=vi.fn();
  await expect(readSalesforcePractice(credential,"invalid",request)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
 });
});
