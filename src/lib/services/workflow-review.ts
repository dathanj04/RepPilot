import "server-only";
import {createHash} from "node:crypto";
import {prisma} from "../db";
import {parseOrgSettings} from "../org-settings";
import {predictiveOutreach} from "../domain/predictive-outreach";
import {workflowSuggestions,type WorkflowEvent} from "../domain/workflow-automation";
export async function reviewWorkflows(organizationId:string,now=new Date()){
 const day=now.toISOString().slice(0,10),week=new Date(+now-7*86400000);
 const org=await prisma.organization.findUniqueOrThrow({where:{id:organizationId},select:{settings:true}});
 const settings=parseOrgSettings(org.settings);
 if(!settings.workflowRules.some(r=>r.enabled))return {created:0,matched:0,remaining:0};
 const [accounts,tasks,lunches,interactions,members]=await Promise.all([
 prisma.account.findMany({where:{organizationId,status:"ACTIVE"},select:{id:true,name:true,state:true,territoryId:true,lastVisitAt:true,visitFrequencyDays:true,assignments:{where:{organizationId},select:{id:true,userId:true,createdAt:true}}}}),
 prisma.followUpTask.findMany({where:{organizationId,status:"OPEN",dueDate:{lt:now}},select:{id:true,accountId:true,ownerId:true,dueDate:true}}),
 prisma.lunchBooking.findMany({where:{organizationId,OR:[{status:{in:["SCHEDULED","CONFIRMED"]},slotStartsAt:{gt:now,lte:new Date(+now+7*86400000)}},{status:"COMPLETED",slotEndsAt:{gte:week,lte:now}}]},select:{id:true,accountId:true,representativeId:true,status:true,slotStartsAt:true,slotEndsAt:true}}),
 prisma.accountInteraction.findMany({where:{organizationId,occurredAt:{gte:new Date(+now-60*86400000),lte:now}},select:{accountId:true,occurredAt:true,type:true,outcome:true}}),
 prisma.organizationMembership.findMany({where:{organizationId},select:{userId:true}})
 ]);
 const memberIds=new Set(members.map(m=>m.userId)),byId=new Map(accounts.map(a=>[a.id,a]));
 const events:WorkflowEvent[]=[];
 const add=(trigger:WorkflowEvent["trigger"],sourceId:string,occurrence:string,accountId:string|null,representativeId:string)=>{
 if(!accountId||!memberIds.has(representativeId))return;
 const a=byId.get(accountId);if(!a||!a.assignments.some(x=>x.userId===representativeId))return;
 events.push({trigger,sourceId,occurrence,accountId,state:a.state,territoryId:a.territoryId,representativeId});
 };
 for(const t of tasks)if(t.dueDate)add("overdue_task",t.id,t.dueDate.toISOString(),t.accountId,t.ownerId);
 for(const l of lunches)add(l.status==="COMPLETED"?"completed_lunch":"upcoming_lunch",l.id,l.slotStartsAt.toISOString(),l.accountId,l.representativeId);
 for(const a of accounts)for(const assignment of a.assignments)if(assignment.createdAt>=week&&assignment.createdAt<=now)add("new_assignment",assignment.id,assignment.createdAt.toISOString(),a.id,assignment.userId);
 const signals=predictiveOutreach({accounts,interactions,tasks:[],lunches:[],now,defaultDays:settings.staleBriefingDays});
 for(const signal of signals){const a=byId.get(signal.id)!;for(const assignment of a.assignments){
 if(signal.signals.some(s=>s.code==="cadence"))add("visit_due",a.id,a.lastVisitAt?.toISOString()??day,a.id,assignment.userId);
 if(signal.signals.some(s=>s.code==="decline"))add("engagement_decline",a.id,day.slice(0,7),a.id,assignment.userId);
 }}
 const matches=workflowSuggestions(settings.workflowRules,events);
 const labels={overdue_task:"Review overdue follow-up",visit_due:"Review return visit",engagement_decline:"Review declining recorded engagement",upcoming_lunch:"Prepare for upcoming lunch",completed_lunch:"Review post-lunch follow-up",new_assignment:"Review newly assigned practice"};
 const ids=matches.map(m=>"wf_"+createHash("sha256").update(JSON.stringify([organizationId,m.key])).digest("hex"));
 const existing=await prisma.notification.findMany({where:{organizationId,id:{in:ids}},select:{id:true}});
 const seen=new Set(existing.map(x=>x.id));
 const pending=matches.map((m,i)=>({m,id:ids[i]})).filter(x=>!seen.has(x.id));
 const batch=pending.slice(0,100);
 const result=await prisma.notification.createMany({data:batch.map(({m,id})=>({id,organizationId,userId:m.event.representativeId,kind:"workflow_review",title:labels[m.event.trigger],body:"Review the recorded outreach signal for "+byId.get(m.event.accountId)!.name+".",href:"/accounts/"+m.event.accountId})),skipDuplicates:true});
 return {created:result.count,matched:matches.length,remaining:Math.max(0,pending.length-batch.length)};
}
