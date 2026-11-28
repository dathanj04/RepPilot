import {describe,it,expect} from "vitest";
import {predictiveOutreach} from "./predictive-outreach";
const now=new Date("2026-11-28T12:00:00Z"),day=86400000;
const account=(id:string)=>({id,name:id,lastVisitAt:new Date(+now-day),visitFrequencyDays:14});
const base={now,defaultDays:30,accounts:[account("a"),account("b")],interactions:[],tasks:[],lunches:[]};
describe("predictive outreach",()=>{
 it("prioritizes overdue commitments over cadence",()=>{
 const r=predictiveOutreach({...base,accounts:[account("a"),{...account("b"),lastVisitAt:new Date(+now-60*day)}],tasks:[{accountId:"a",dueDate:new Date(+now-day)}]});
 expect(r.map(x=>x.id)).toEqual(["a","b"]);
 });
 it("requires enough prior activity and ignores future and canceled visits",()=>{
 const r=predictiveOutreach({...base,interactions:[...Array.from({length:3},()=>({accountId:"a",occurredAt:new Date(+now-35*day),type:"phone_call",outcome:"completed"})),{accountId:"a",occurredAt:new Date(+now+day),type:"office_visit",outcome:"completed"},{accountId:"a",occurredAt:now,type:"office_visit",outcome:"canceled"}]});
 expect(r[0].signals.map(s=>s.code)).toContain("decline");expect(r[0].recent).toBe(0);expect(r[0].previous).toBe(3);
 });
 it("does not flag healthy accounts without evidence",()=>expect(predictiveOutreach(base)).toEqual([]));
});
