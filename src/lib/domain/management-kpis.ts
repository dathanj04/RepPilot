import {z} from "zod";
import {PHYSICAL_VISIT_TYPES} from "./catalog";
import {effectiveVisitFrequency} from "./visit-frequency";
import {regionForState} from "./outreach-playbooks";
export const kpiMetrics={visits:"Recorded physical visits",lunches:"Completed lunch bookings",touchpoints:"Recorded outreach touchpoints",followUps:"Follow-up completion (%)",coverage:"Current territory coverage (%)"} as const;
export const kpiSchema=z.object({id:z.string().uuid(),metric:z.enum(["visits","lunches","touchpoints","followUps","coverage"]),period:z.enum(["day","week","month"]),scope:z.enum(["organization","region","territory","representative"]),scopeId:z.string().max(120),target:z.number().int().min(1).max(1000000)}).superRefine((g,c)=>{
 if((g.metric==="followUps"||g.metric==="coverage")&&g.target>100)c.addIssue({code:"custom",path:["target"],message:"Percentage target must be 1–100"});
 if(g.metric==="coverage"&&g.period!=="month")c.addIssue({code:"custom",path:["period"],message:"Coverage is a current snapshot reviewed monthly"});
 if(g.scope==="organization"?g.scopeId!=="":!g.scopeId)c.addIssue({code:"custom",path:["scopeId"],message:"Choose a scope"});
 if(g.scope==="region"&&!["Northeast","Midwest","South","West"].includes(g.scopeId))c.addIssue({code:"custom",path:["scopeId"],message:"Choose a US region"});
});
export type KpiGoal=z.infer<typeof kpiSchema>;
type Account={id:string;state:string;territoryId:string|null;status:string;lastVisitAt:Date|null;visitFrequencyDays:number|null;assignments:{userId:string}[]};
type Touch={accountId:string;userId:string;type:string;outcome:string|null;occurredAt:Date};
type Lunch={accountId:string;representativeId:string;status:string;slotStartsAt:Date;slotEndsAt:Date};
type Task={accountId:string|null;ownerId:string;status:string;dueDate:Date|null;completedAt:Date|null};
const DAY=86400000;
const touchTypes=new Set([...PHYSICAL_VISIT_TYPES,"phone_call","virtual_meeting","follow_up"]);
export function kpiPeriodStarts(now:Date){const day=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));return {day,week:new Date(+day-((day.getUTCDay()+6)%7)*DAY),month:new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1))};}
export function measureKpi(goal:KpiGoal,input:{accounts:Account[];touches:Touch[];lunches:Lunch[];tasks:Task[];now:Date;defaultDays:number}){
 const {now}=input,start=kpiPeriodStarts(now)[goal.period];
 const geography=(a:Account)=>goal.scope==="region"?regionForState(a.state)===goal.scopeId:goal.scope==="territory"?a.territoryId===goal.scopeId:true;
 const allowed=new Set(input.accounts.filter(geography).map(a=>a.id));
 const record=(accountId:string|null,userId:string)=>goal.scope==="representative"?userId===goal.scopeId:goal.scope==="organization"?true:accountId!==null&&allowed.has(accountId);
 const during=(d:Date)=>d>=start&&d<=now;
 let actual:number|null=0,denominator:number|null=null;
 if(goal.metric==="visits"||goal.metric==="touchpoints"){
  const types=goal.metric==="visits"?PHYSICAL_VISIT_TYPES:touchTypes;
  actual=input.touches.filter(v=>record(v.accountId,v.userId)&&during(v.occurredAt)&&types.has(v.type)&&(v.outcome==="completed"||v.outcome===null)).length;
 }else if(goal.metric==="lunches"){
  actual=input.lunches.filter(l=>record(l.accountId,l.representativeId)&&l.status==="COMPLETED"&&during(l.slotStartsAt)&&l.slotEndsAt<=now).length;
 }else if(goal.metric==="followUps"){
  const due=input.tasks.filter(t=>record(t.accountId,t.ownerId)&&t.dueDate!==null&&during(t.dueDate)&&["OPEN","DONE"].includes(t.status));
  denominator=due.length;actual=denominator?100*due.filter(t=>t.status==="DONE"&&t.completedAt!==null&&t.completedAt<=now).length/denominator:null;
 }else{
  const accounts=input.accounts.filter(a=>a.status==="ACTIVE"&&geography(a)&&(goal.scope!=="representative"||a.assignments.some(x=>x.userId===goal.scopeId)));
  denominator=accounts.length;actual=denominator?100*accounts.filter(a=>a.lastVisitAt!==null&&a.lastVisitAt<=now&&+now-+a.lastVisitAt<effectiveVisitFrequency(a.visitFrequencyDays,input.defaultDays)*DAY).length/denominator:null;
 }
 return {actual,denominator,start,attainment:actual===null?null:Math.round(100*actual/goal.target),met:actual===null?null:actual>=goal.target};
}
