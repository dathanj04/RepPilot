import "server-only";
import {prisma} from "../db";
import {parseOrgSettings} from "../org-settings";
import {kpiPeriodStarts,measureKpi} from "../domain/management-kpis";
export async function loadManagementKpis(organizationId:string,now=new Date()){
 const starts=kpiPeriodStarts(now),start=new Date(Math.min(+starts.day,+starts.week,+starts.month));
 const [org,accounts,touches,lunches,tasks,territories,members]=await Promise.all([
 prisma.organization.findUniqueOrThrow({where:{id:organizationId},select:{settings:true}}),
 prisma.account.findMany({where:{organizationId},select:{id:true,state:true,territoryId:true,status:true,lastVisitAt:true,visitFrequencyDays:true,assignments:{where:{organizationId},select:{userId:true}}}}),
 prisma.accountInteraction.findMany({where:{organizationId,occurredAt:{gte:start,lte:now}},select:{accountId:true,userId:true,type:true,outcome:true,occurredAt:true}}),
 prisma.lunchBooking.findMany({where:{organizationId,slotStartsAt:{gte:start,lte:now}},select:{accountId:true,representativeId:true,status:true,slotStartsAt:true,slotEndsAt:true}}),
 prisma.followUpTask.findMany({where:{organizationId,dueDate:{gte:start,lte:now}},select:{accountId:true,ownerId:true,status:true,dueDate:true,completedAt:true}}),
 prisma.territory.findMany({where:{organizationId},select:{id:true,name:true},orderBy:{name:"asc"}}),
 prisma.organizationMembership.findMany({where:{organizationId},select:{userId:true,user:{select:{name:true}}}})
 ]);
 const settings=parseOrgSettings(org.settings);
 const results=settings.managementKpis.map(goal=>{
 const scopeName=goal.scope==="organization"?"Organization":goal.scope==="region"?goal.scopeId:goal.scope==="territory"?territories.find(t=>t.id===goal.scopeId)?.name:members.find(m=>m.userId===goal.scopeId)?.user.name;
 const measurement=measureKpi(goal,{accounts,touches,lunches,tasks,now,defaultDays:settings.staleBriefingDays});
 return {goal,scopeName:scopeName??"Unavailable scope",measurement:scopeName?measurement:{...measurement,actual:null,denominator:null,attainment:null,met:null}};
 });
 return {results,territories,members:members.map(m=>({id:m.userId,name:m.user.name})),now};
}
