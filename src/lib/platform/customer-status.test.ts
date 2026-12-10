import { describe, expect, it } from "vitest";
import { classifySubscription, csvCell } from "./customer-status";
describe("customer billing categories",()=>{
 const now=new Date("2026-12-10T00:00:00Z");
 it("does not mistake placeholder or active labels for verified payments",()=>{
  for(const status of ["demo","active","paid","unknown"]) expect(classifySubscription({status,createdAt:now},now)).toBe("Billing unverified");
  expect(classifySubscription(null,now)).toBe("Billing unverified");
 });
 it("uses nominal trial length only for explicit trial records",()=>{
  expect(classifySubscription({status:"trialing",createdAt:new Date("2026-12-01T00:00:00Z")},now)).toBe("Trial recorded");
  expect(classifySubscription({status:"trialing",createdAt:new Date("2026-11-26T00:00:00Z")},now)).toBe("Trial expired recorded");
 });
 it("protects spreadsheet formula cells and quotes",()=>{
  expect(csvCell("=1+1")).toBe("\"'=1+1\"");
  expect(csvCell("a,b")).toBe("\"a,b\"");
  expect(csvCell('a"b')).toBe('"a""b"');
 });
});
