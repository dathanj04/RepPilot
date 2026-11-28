import "server-only";
import {prisma} from "../db";
import {parseOrgSettings} from "../org-settings";
import {regions,regionForState} from "../domain/outreach-playbooks";
import {PHYSICAL_VISIT_TYPES} from "../domain/catalog";
import {effectiveVisitFrequency} from "../domain/visit-frequency";
import {kpiPeriodStarts} from "../domain/management-kpis";
import {loadManagementKpis} from "./management-kpis";
export async function loadExecutiveDashboard(organizationId:string,requested:unknown,now=new Date()){
 const period=requested==="week"||requested==="quarter"?requested:"month";
 const start=period==="quarter"?new Date(Date.UTC(now.getUTCFullYear(),Math.floor(now.getUTCMonth()/3)*3,1)):kpiPeriodStarts(now)[period];
 const [org,accounts,touches,lunches,tasks,members,kpis]=await Promise.all([
 prisma.organization.findUniqueOrThrow({where:{id:organizationId},select:{settings:true}}),
 prisma.account.findMany({where:{organizationId},select:{id:true,name:true,state:true,status:true,lastVisitAt:true,visitFrequencyDays:true,assignments:{where:{organizationId},select:{userId:true}}}}),
 prisma.accountInteraction.findMany({where:{organizationId,occurredAt:{gte:start,lte:now}},select:{accountId:true,userId:true,type:true,outcome:true}}),
 prisma.lunchBooking.findMany({where:{organizationId,slotStartsAt:{gte:start,lte:now},slotEndsAt:{lte:now},status:"COMPLETED"},select:{accountId:true,representativeId:true}}),
 prisma.followUpTask.findMany({where:{organizationId,OR:[{status:"OPEN"},{dueDate:{gte:start,lte:now},status:"DONE"}]},select:{accountId:true,ownerId:true,status:true,dueDate:true,completedAt:true}}),
 prisma.organizationMembership.findMany({where:{organizationId},select:{userId:true,user:{select:{name:true}}}}),
 loadManagementKpis(organizationId,now)
 ]);
 const defaultDays=parseOrgSettings(org.settings).staleBriefingDays;
 const active=accounts.filter(a=>a.status==="ACTIVE");
 const covered=(a:typeof accounts[number])=>a.lastVisitAt!==null&&a.lastVisitAt<=now&&+now-+a.lastVisitAt<effectiveVisitFrequency(a.visitFrequencyDays,defaultDays)*86400000;
 const completed=touches.filter(t=>t.outcome==="completed"||t.outcome===null);
 const visits=completed.filter(t=>PHYSICAL_VISIT_TYPES.has(t.type));
 const summarize=(ids:Set<string>|null,rep?:string)=>{
 const match=(accountId:string|null,userId:string)=>(!ids||(accountId!==null&&ids.has(accountId)))&&(!rep||userId===rep);
 const offices=active.filter(a=>(!ids||ids.has(a.id))&&(!rep||a.assignments.some(x=>x.userId===rep)));
 const eligible=tasks.filter(t=>match(t.accountId,t.ownerId)&&t.dueDate!==null&&t.dueDate>=start&&t.dueDate<=now);
 const done=eligible.filter(t=>t.status==="DONE"&&t.completedAt!==null&&t.completedAt<=now).length;
 const coveredCount=offices.filter(covered).length;
 return {accounts:offices.length,covered:coveredCount,coverage:offices.length?100*coveredCount/offices.length:null,due:offices.length-coveredCount,unassigned:offices.filter(a=>!a.assignments.length).length,visits:visits.filter(v=>match(v.accountId,v.userId)).length,lunches:lunches.filter(l=>match(l.accountId,l.representativeId)).length,overdue:tasks.filter(t=>match(t.accountId,t.ownerId)&&t.status==="OPEN"&&t.dueDate!==null&&t.dueDate<now).length,followUpRate:eligible.length?100*done/eligible.length:null,followUpEligible:eligible.length};
 };
 const regionRows=[...Object.keys(regions),"Unknown region"].map(name=>({name,...summarize(new Set(accounts.filter(a=>(regionForState(a.state)??"Unknown region")===name).map(a=>a.id)))}));
 const goals=kpis.results.map(r=>r.measurement.met);
 const gaps=active.filter(a=>!covered(a)).sort((a,b)=>(a.lastVisitAt?.getTime()??-Infinity)-(b.lastVisitAt?.getTime()??-Infinity)||a.name.localeCompare(b.name)).slice(0,20).map(a=>({id:a.id,name:a.name,state:a.state,lastVisitAt:a.lastVisitAt,unassigned:!a.assignments.length}));
 return {period,start,now,total:summarize(null),regions:regionRows,representatives:members.map(m=>({id:m.userId,name:m.user.name,...summarize(null,m.userId)})),goals:{total:goals.length,met:goals.filter(g=>g===true).length,below:goals.filter(g=>g===false).length,unavailable:goals.filter(g=>g===null).length},gaps};
}
