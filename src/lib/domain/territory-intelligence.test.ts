import { describe, expect, it } from "vitest";
import { territoryIntelligence } from "./territory-intelligence";
const now=new Date("2026-11-28T12:00:00Z"),monthStart=new Date("2026-11-01T00:00:00Z");
const base={now,monthStart,defaultDays:30,members:[{id:"rep",name:"Rep"}],territories:[{id:"north",name:"North"}]};
describe("territory intelligence",()=>{
  it("respects custom intervals and separates unassigned accounts",()=>{
    const accounts=[
      {id:"a",name:"A",territoryId:"north",lastVisitAt:new Date("2026-11-18"),visitFrequencyDays:7,assignments:[{userId:"rep"}]},
      {id:"b",name:"B",territoryId:"north",lastVisitAt:new Date("2026-11-18"),visitFrequencyDays:null,assignments:[{userId:"rep"}]},
      {id:"c",name:"C",territoryId:null,lastVisitAt:null,visitFrequencyDays:null,assignments:[]},
    ];
    const result=territoryIntelligence({...base,accounts,interactions:[],tasks:[]});
    expect(result.coverage).toBe(33);expect(result.due).toBe(2);expect(result.unassigned).toBe(1);expect(result.territories[0].coverage).toBe(50);
  });
  it("counts completed physical visits, not calls or canceled visits",()=>{
    const interactions=["office_visit","phone_call","drop_off"].map((type,i)=>({accountId:"a",userId:"rep",type,outcome:i===2?"canceled":"completed",occurredAt:now}));
    expect(territoryIntelligence({...base,accounts:[],interactions,tasks:[]}).visits).toBe(1);
  });
  it("uses only tasks due through today and represents empty rates as unavailable",()=>{
    const tasks=[{ownerId:"rep",status:"DONE",dueDate:new Date("2026-11-10"),completedAt:new Date("2026-11-11")},{ownerId:"rep",status:"OPEN",dueDate:new Date("2026-11-12"),completedAt:null},{ownerId:"rep",status:"OPEN",dueDate:new Date("2026-12-01"),completedAt:null}];
    const result=territoryIntelligence({...base,accounts:[],interactions:[],tasks});
    expect(result.coverage).toBeNull();expect(result.completionRate).toBe(50);expect(result.overdue).toBe(1);
    expect(territoryIntelligence({...base,accounts:[],interactions:[],tasks:[]}).completionRate).toBeNull();
  });
});
