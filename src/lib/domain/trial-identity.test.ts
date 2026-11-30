import {describe,it,expect} from "vitest";
import {trialEmailDigest} from "./trial-identity";
import {trialAccess,newTrial} from "./trial";
describe("single trial identity",()=>{
 it("normalizes email casing and whitespace",()=>expect(trialEmailDigest(" Test@Example.com ")).toBe(trialEmailDigest("test@example.com")));
 it("distinguishes different email addresses",()=>expect(trialEmailDigest("a@example.com")).not.toBe(trialEmailDigest("b@example.com")));
 it("preserves the original deadline after re-registration",()=>{
 const trial=newTrial(new Date("2026-11-01T00:00:00Z"));
 expect(trialAccess({status:"trialing",...trial},new Date("2026-11-11T00:00:00Z")).daysLeft).toBe(4);
 expect(trialAccess({status:"trialing",...trial},new Date("2026-11-16T00:00:00Z")).allowed).toBe(false);
 });
});
