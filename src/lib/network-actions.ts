"use server";
import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {getBusinessUser} from "./business-access";
import {canEditTeamRecords} from "./permissions";
import {prisma} from "./db";
import {parseOrgSettings} from "./org-settings";
import {networkSchema} from "./domain/healthcare-networks";
export async function saveNetworkAction(form:FormData){
 const user=await getBusinessUser();if(!canEditTeamRecords(user.roleKey))throw Error("Manager required");
 const id=String(form.get("id")??""),remove=form.get("operation")==="remove";
 const parsed=networkSchema.safeParse({id:id||randomUUID(),name:form.get("name"),kind:form.get("kind"),evidence:form.get("evidence"),accountIds:[...new Set(form.getAll("accountId").map(String))]});
 if((!remove&&(!parsed.success||form.get("reviewed")!=="on"))||(remove&&!id))redirect("/manager/networks?notice=Review%20the%20affiliation%20and%20required%20fields");
 try{await prisma.$transaction(async tx=>{
 const org=await tx.organization.findUniqueOrThrow({where:{id:user.organizationId}});
 const groups=parseOrgSettings(org.settings).healthcareNetworks;
 if(id&&!groups.some(g=>g.id===id))throw Error("Unknown group");
 let list=groups.filter(g=>g.id!==id);
 if(!remove&&parsed.success){const g=parsed.data;
 if(await tx.account.count({where:{organizationId:user.organizationId,id:{in:g.accountIds}}})!==g.accountIds.length)throw Error("Unknown account");
 if(list.some(x=>x.name.toLowerCase()===g.name.toLowerCase()))throw Error("Duplicate group");
 list=[...list,g];}
 if(list.length>100)throw Error("Group limit");
 const original=org.settings&&typeof org.settings==="object"&&!Array.isArray(org.settings)?org.settings:{};
 if((await tx.organization.updateMany({where:{id:org.id,updatedAt:org.updatedAt},data:{settings:{...original,healthcareNetworks:list}}})).count!==1)throw Error("Concurrent update");
 await tx.auditLog.create({data:{organizationId:org.id,actorId:user.id,action:remove?"network.removed":"network.saved",entityType:"HealthcareNetwork",entityId:remove?id:parsed.success?parsed.data.id:id}});
 },{isolationLevel:"Serializable"});}catch{redirect("/manager/networks?notice=Save%20blocked.%20Review%20accounts%20and%20group%20limits.");}
 redirect("/manager/networks?notice=Group%20saved");
}
