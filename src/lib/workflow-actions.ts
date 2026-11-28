"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {getBusinessUser} from "./business-access";
import {canEditTeamRecords} from "./permissions";
import {prisma} from "./db";
import {parseOrgSettings} from "./org-settings";
import {workflowRuleSchema} from "./domain/workflow-automation";
import {reviewWorkflows} from "./services/workflow-review";
import {consumeSharedRateLimit} from "./domain/rate-limit-store";
export async function saveWorkflowAction(form:FormData){
 const user=await getBusinessUser();if(!canEditTeamRecords(user.roleKey))throw Error("Manager access required");
 const id=String(form.get("id")??""),remove=form.get("operation")==="remove";
 const parsed=workflowRuleSchema.safeParse({id:id||randomUUID(),trigger:form.get("trigger"),enabled:form.get("enabled")==="on",region:form.get("region"),territoryId:form.get("territoryId"),representativeId:form.get("representativeId")});
 if(!remove&&!parsed.success||remove&&!id)redirect("/manager/workflows?notice=Invalid%20rule");
 try{await prisma.$transaction(async tx=>{
 const org=await tx.organization.findUniqueOrThrow({where:{id:user.organizationId}});
 const rules=parseOrgSettings(org.settings).workflowRules;
 if(id&&!rules.some(r=>r.id===id))throw Error("Unknown rule");
 let list=rules.filter(r=>r.id!==id);
 if(!remove&&parsed.success){const rule=parsed.data;
 if(rule.territoryId&&!await tx.territory.findFirst({where:{id:rule.territoryId,organizationId:user.organizationId}}))throw Error("Unknown territory");
 if(rule.representativeId&&!await tx.organizationMembership.findFirst({where:{userId:rule.representativeId,organizationId:user.organizationId}}))throw Error("Unknown member");
 list=[...list,rule];}
 if(list.length>100)throw Error("Rule limit");
 const original=org.settings&&typeof org.settings==="object"&&!Array.isArray(org.settings)?org.settings:{};
 const updated=await tx.organization.updateMany({where:{id:org.id,updatedAt:org.updatedAt},data:{settings:{...original,workflowRules:list}}});
 if(updated.count!==1)throw Error("Concurrent update");
 await tx.auditLog.create({data:{organizationId:org.id,actorId:user.id,action:remove?"workflow.removed":"workflow.saved",entityType:"WorkflowRule",entityId:remove?id:parsed.success?parsed.data.id:id}});
 },{isolationLevel:"Serializable"});}catch{redirect("/manager/workflows?notice=Save%20blocked.%20Review%20rule%20and%20try%20again.");}
 redirect("/manager/workflows?notice=Rule%20saved");
}
export async function runWorkflowReviewAction(){
 const user=await getBusinessUser();if(!canEditTeamRecords(user.roleKey))throw Error("Manager access required");
 if(!(await consumeSharedRateLimit(prisma,"workflow-review:"+user.organizationId,3,600000)).ok)redirect("/manager/workflows?notice=Review%20limit%20reached");
 let notice:string;
 try{const r=await reviewWorkflows(user.organizationId);notice=r.created+" internal notifications created; "+r.matched+" matching events; "+r.remaining+" pending before next review.";}catch{notice="Review failed. Check notifications before retrying.";}
 redirect("/manager/workflows?notice="+encodeURIComponent(notice));
}
