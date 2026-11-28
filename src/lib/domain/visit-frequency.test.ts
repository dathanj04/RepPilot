import { describe, expect, it } from "vitest";
import { parseVisitFrequency, effectiveVisitFrequency } from "./visit-frequency";
import { territoryPriorities } from "./territory-priorities";
import { recommendVisitNextAction } from "./visit-next-action";
describe("account visit frequency", () => {
  it("preserves absent fields and supports clearing overrides", () => {
    expect(parseVisitFrequency(null)).toBeUndefined();
    expect(parseVisitFrequency("")).toBeNull();
    expect(parseVisitFrequency("14")).toBe(14);
    expect(effectiveVisitFrequency(null, 30)).toBe(30);
  });
  it("rejects invalid intervals", () => {
    for (const value of ["0","366","1.5","-7","abc","1e2"]) expect(() => parseVisitFrequency(value)).toThrow();
  });
  it("uses account-specific cadence in both recommendations", () => {
    const now = new Date("2026-11-28T12:00:00Z");
    const lastVisitAt = new Date("2026-11-18T12:00:00Z");
    const accounts = [{id:"weekly",name:"Weekly",lastVisitAt,visitFrequencyDays:7},{id:"monthly",name:"Monthly",lastVisitAt,visitFrequencyDays:30}];
    expect(territoryPriorities(accounts,[],[],now,14).map(a=>a.id)).toEqual(["weekly"]);
    expect(recommendVisitNextAction({now,lastVisitAt,staleDays:7,tasks:[],upcomingLunch:null}).heading).toContain("return visit");
  });
});
