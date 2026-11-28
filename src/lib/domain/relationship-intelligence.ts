import { PHYSICAL_VISIT_TYPES } from "./catalog";
import { effectiveVisitFrequency } from "./visit-frequency";
type Interaction={type:string;outcome:string|null;occurredAt:Date;userId:string;completedActivities:string[]};
type Task={dueDate:Date|null};
type Lunch={status:string;slotStartsAt:Date};
const DAY=86400000;
const engagementTypes=new Set([...PHYSICAL_VISIT_TYPES,"phone_call","virtual_meeting","follow_up"]);
export function relationshipIntelligence(input:{now:Date;lastVisitAt:Date|null;visitFrequencyDays:number|null;defaultDays:number;interactions:Interaction[];tasks:Task[];lunches:Lunch[];contactCount:number}){
 const {now}=input;
 const interval=effectiveVisitFrequency(input.visitFrequencyDays,input.defaultDays);
 const recent=input.interactions.filter(i=>i.occurredAt<=now&&i.occurredAt.getTime()>=now.getTime()-90*DAY&&engagementTypes.has(i.type)&&(i.outcome==="completed"||i.outcome===null));
 const physical=recent.filter(i=>PHYSICAL_VISIT_TYPES.has(i.type));
 const lastVisit=input.lastVisitAt&&input.lastVisitAt<=now?input.lastVisitAt:null;
 const daysSinceVisit=lastVisit?Math.floor((+now-+lastVisit)/DAY):null;
 const overdue=input.tasks.filter(t=>t.dueDate!==null&&t.dueDate<now).length;
 const status=overdue?"Follow-up overdue":daysSinceVisit===null?"No visit recorded":daysSinceVisit>=interval?"Visit due":"Within visit cadence";
 const reason=overdue?"Recorded follow-up tasks are past due.":daysSinceVisit===null?"No completed physical visit is recorded.":daysSinceVisit>=interval?"The configured return-visit interval has elapsed.":"The last recorded visit is within the configured interval.";
 const recommendation=overdue?"Review and complete outstanding commitments.":daysSinceVisit===null?"Plan an introductory visit.":daysSinceVisit>=interval?"Review the practice for a return visit.":input.contactCount===0?"Identify an appropriate office contact.":"Review recent activity before your next outreach.";
 const activity=recent.reduce<Record<string,number>>((counts,i)=>{counts[i.type]=(counts[i.type]??0)+1;return counts;},{});
 return {status,reason,recommendation,interval,daysSinceVisit,physicalVisits:physical.length,engagements:recent.length,representatives:new Set(recent.map(i=>i.userId)).size,openTasks:input.tasks.length,overdue,completedLunches:input.lunches.filter(l=>l.status==="COMPLETED"&&l.slotStartsAt<=now&&l.slotStartsAt.getTime()>=now.getTime()-90*DAY).length,activity};
}
