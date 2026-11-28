import { describe, expect, it } from "vitest";
import { dailyOutreach, availableFocus, validateFocus } from "./daily-outreach";
const now=new Date("2026-11-28T15:00:00Z"),dayStart=new Date("2026-11-28T06:00:00Z"),dayEnd=new Date("2026-11-29T06:00:00Z");
const base={now,dayStart,dayEnd,tasks:[],appointments:[],priorities:[],themes:[],routeAccountIds:[]};
describe("daily outreach",()=>{
 it("excludes completed and future-day appointments and separates due tasks",()=>{
 const appointments=[{id:"a",accountId:"a",name:"A",startsAt:now,endsAt:new Date("2026-11-28T16:00:00Z"),kind:"meeting" as const},{id:"b",accountId:"b",name:"B",startsAt:dayEnd,endsAt:new Date("2026-11-29T07:00:00Z"),kind:"lunch" as const}];
 const tasks=[{id:"t",title:"Call",dueDate:dayStart,accountId:"a"},{id:"u",title:"Tomorrow",dueDate:dayEnd,accountId:null}];
 const plan=dailyOutreach({...base,appointments,tasks});
 expect(plan.appointments.map(a=>a.id)).toEqual(["a"]);expect(plan.dueCount).toBe(1);expect(plan.overdueCount).toBe(1);
 });
 it("does not duplicate planned or follow-up accounts as additional visits",()=>{
 const priorities=["a","b","c"].map(id=>({id,name:id,heading:"Review",detail:"Visit",rank:4}));
 const plan=dailyOutreach({...base,priorities,routeAccountIds:["a"],tasks:[{id:"t",title:"Call",dueDate:now,accountId:"b"}]});
 expect(plan.candidates.map(a=>a.id)).toEqual(["c"]);
 });
 it("rejects invented AI output and has a deterministic fallback",()=>{
 const plan=dailyOutreach({...base,themes:[{id:"t",title:"Theme"}]});
 const options=availableFocus(plan);
 expect(options).toEqual(["Review monthly outreach themes"]);
 expect(validateFocus({focus:"Book a new appointment"},options)).toBeNull();
 expect(validateFocus({focus:options[0]},options)).toBe(options[0]);
 });
});
