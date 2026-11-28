import { describe,expect,it } from "vitest";
import { relationshipIntelligence } from "./relationship-intelligence";
const now=new Date("2026-11-28T12:00:00Z");
const base={now,lastVisitAt:null,visitFrequencyDays:7,defaultDays:30,interactions:[],tasks:[],lunches:[],contactCount:0};
describe("relationship intelligence",()=>{
 it("does not infer engagement from missing data",()=>{const r=relationshipIntelligence(base);expect(r.status).toBe("No visit recorded");expect(r.daysSinceVisit).toBeNull();expect(r.engagements).toBe(0);});
 it("respects visit cadence and prioritizes outstanding commitments",()=>{
  const lastVisitAt=new Date("2026-11-18");
  expect(relationshipIntelligence({...base,lastVisitAt}).status).toBe("Visit due");
  expect(relationshipIntelligence({...base,lastVisitAt,visitFrequencyDays:30}).status).toBe("Within visit cadence");
  expect(relationshipIntelligence({...base,lastVisitAt,tasks:[{dueDate:lastVisitAt}]}).status).toBe("Follow-up overdue");
 });
 it("counts only qualifying recorded activity within 90 days",()=>{
  const interactions=[{type:"office_visit",outcome:"completed",occurredAt:now,userId:"rep",completedActivities:[]},{type:"phone_call",outcome:"completed",occurredAt:now,userId:"rep",completedActivities:[]},{type:"office_visit",outcome:"canceled",occurredAt:now,userId:"rep",completedActivities:[]},{type:"office_visit",outcome:"completed",occurredAt:new Date("2026-01-01"),userId:"rep",completedActivities:[]}];
  const r=relationshipIntelligence({...base,interactions});expect(r.engagements).toBe(2);expect(r.physicalVisits).toBe(1);expect(r.representatives).toBe(1);
 });
});
