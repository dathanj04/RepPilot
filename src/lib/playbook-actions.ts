"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {getBusinessUser} from "./business-access";
import {canEditTeamRecords} from "./permissions";
import {prisma} from "./db";
import {parseOrgSettings} from "./org-settings";
import {playbookSchema,playbookLines,regionForState} from "./domain/outreach-playbooks";
export async function savePlaybookAction(form:FormData){
 const user=await getBusinessUser();
 if(!canEditTeamRecords(user.roleKey))throw Error("Manager access required.");
 const id=String(form.get("id")??"");
 const parsed=playbookSchema.safeParse({id:id||randomUUID(),title:form.get("title"),specialty:form.get("specialty"),region:form.get("region"),state:form.get("state"),territoryId:form.get("territoryId"),objective:form.get("objective"),cadenceDays:Number(form.get("cadenceDays")),talkingPoints:playbookLines(form.get("talkingPoints")),resources:playbookLines(form.get("resources")),followUps:playbookLines(form.get("followUps")),status:form.get("status")});
 if(!parsed.success)redirect("/manager/playbooks?notice=Invalid%20playbook%20fields");
 const p=parsed.data;
 if(p.region&&p.state&&regionForState(p.state)!==p.region)redirect("/manager/playbooks?notice=State%20does%20not%20match%20region");
 try{
 await prisma.$transaction(async tx=>{
  if(p.territoryId&&!await tx.territory.findFirst({where:{id:p.territoryId,organizationId:user.organizationId}}))throw Error("Invalid territory");
  const org=await tx.organization.findUniqueOrThrow({where:{id:user.organizationId}});
  const settings=parseOrgSettings(org.settings);
  if(id&&!settings.outreachPlaybooks.some(x=>x.id===id))throw Error("Unknown playbook");
  const list=[...settings.outreachPlaybooks.filter(x=>x.id!==p.id),p];
  if(list.length>50)throw Error("Limit reached");
  const original=org.settings&&typeof org.settings==="object"&&!Array.isArray(org.settings)?org.settings:{};
  const changed=await tx.organization.updateMany({where:{id:org.id,updatedAt:org.updatedAt},data:{settings:{...original,outreachPlaybooks:list}}});
  if(changed.count!==1)throw Error("Concurrent update");
  await tx.auditLog.create({data:{organizationId:org.id,actorId:user.id,action:"outreach.playbook.saved",entityType:"OutreachPlaybook",entityId:p.id,metadata:{status:p.status}}});
 },{isolationLevel:"Serializable"});
 }catch{redirect("/manager/playbooks?notice=Save%20blocked.%20Refresh%20and%20review%20the%20fields.");}
 redirect("/manager/playbooks?notice=Playbook%20saved");
}
