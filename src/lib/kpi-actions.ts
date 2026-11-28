"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {getBusinessUser} from "./business-access";
import {canEditTeamRecords} from "./permissions";
import {prisma} from "./db";
import {parseOrgSettings} from "./org-settings";
import {kpiSchema} from "./domain/management-kpis";
export async function saveKpiAction(form:FormData){
 const user=await getBusinessUser();
 if(!canEditTeamRecords(user.roleKey))throw Error("Manager access required.");
 const id=String(form.get("id")??""),remove=form.get("operation")==="remove";
 const parsed=kpiSchema.safeParse({id:id||randomUUID(),metric:form.get("metric"),period:form.get("period"),scope:form.get("scope"),scopeId:form.get("scopeId"),target:Number(form.get("target"))});
 if(!remove&&!parsed.success)redirect("/manager/kpis?notice=Invalid%20KPI%20fields");
 if(remove&&!id)redirect("/manager/kpis?notice=Select%20a%20goal");
 try{await prisma.$transaction(async tx=>{
 const org=await tx.organization.findUniqueOrThrow({where:{id:user.organizationId}});
 const goals=parseOrgSettings(org.settings).managementKpis;
 if(id&&!goals.some(g=>g.id===id))throw Error("Unknown goal");
 let list=goals.filter(g=>g.id!==id);
 if(!remove&&parsed.success){
 const g=parsed.data;
 if(g.scope==="territory"&&!await tx.territory.findFirst({where:{id:g.scopeId,organizationId:user.organizationId},select:{id:true}}))throw Error("Invalid territory");
 if(g.scope==="representative"&&!await tx.organizationMembership.findFirst({where:{userId:g.scopeId,organizationId:user.organizationId},select:{id:true}}))throw Error("Invalid representative");
 if(list.some(x=>x.scope===g.scope&&x.scopeId===g.scopeId&&x.metric===g.metric&&x.period===g.period))throw Error("Duplicate goal");
 list=[...list,g];
 }
 if(list.length>200)throw Error("Goal limit");
 const original=org.settings&&typeof org.settings==="object"&&!Array.isArray(org.settings)?org.settings:{};
 const updated=await tx.organization.updateMany({where:{id:org.id,updatedAt:org.updatedAt},data:{settings:{...original,managementKpis:list}}});
 if(updated.count!==1)throw Error("Concurrent update");
 await tx.auditLog.create({data:{organizationId:org.id,actorId:user.id,action:remove?"kpi.removed":"kpi.saved",entityType:"ManagementKpi",entityId:parsed.success?parsed.data.id:id}});
 },{isolationLevel:"Serializable"});}catch{redirect("/manager/kpis?notice=Save%20blocked.%20Check%20scope%2C%20duplicates%20and%20goal%20limit.");}
 redirect("/manager/kpis?notice=KPI%20settings%20saved");
}
