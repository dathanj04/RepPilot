"use server";
import {getBusinessUser} from "./business-access";
import {accountEditScope} from "./permissions";
import {prisma} from "./db";
import {parseOrgSettings} from "./org-settings";
import {matchingPlaybooks} from "./domain/outreach-playbooks";
import {followUpDraft,followUpKinds,safeRecipient,type FollowUpKind} from "./domain/follow-up-draft";
import {PHYSICAL_VISIT_TYPES} from "./domain/catalog";
import {consumeSharedRateLimit} from "./domain/rate-limit-store";
export async function prepareFollowUpAction(accountId:string,kind:FollowUpKind){
 const user=await getBusinessUser();
 if(typeof accountId!=="string"||!followUpKinds.includes(kind))return {error:"Invalid request."} as const;
 if(!(await consumeSharedRateLimit(prisma,"follow-up-draft:"+user.id,30,600000)).ok)return {error:"Try again later."} as const;
 const now=new Date();
 const account=await prisma.account.findFirst({where:{id:accountId,...accountEditScope(user),status:"ACTIVE"},select:{specialty:true,state:true,territoryId:true,email:true,contacts:{where:{isPrimary:true},select:{email:true},take:1},interactions:{where:{userId:user.id,organizationId:user.organizationId,occurredAt:{lte:now},type:{in:[...PHYSICAL_VISIT_TYPES]},OR:[{outcome:"completed"},{outcome:null}]},select:{id:true},take:1},lunches:{where:{organizationId:user.organizationId,representativeId:user.id,status:"COMPLETED",slotEndsAt:{lte:now}},select:{id:true},take:1},_count:{select:{tasks:{where:{organizationId:user.organizationId,ownerId:user.id,status:"OPEN"}}}}}});
 if(!account)return {error:"Account unavailable."} as const;
 const org=await prisma.organization.findUniqueOrThrow({where:{id:user.organizationId},select:{settings:true}});
 const playbook=matchingPlaybooks(parseOrgSettings(org.settings).outreachPlaybooks,account.specialty,{state:account.state,territoryId:account.territoryId})[0];
 const draft=followUpDraft({kind,repName:user.name,hasRecordedVisit:account.interactions.length>0,hasCompletedLunch:account.lunches.length>0,openTasks:account._count.tasks,playbookTitle:playbook?.title??null});
 return {draft:{...draft,to:safeRecipient(account.contacts[0]?.email)||safeRecipient(account.email),guidance:playbook?.followUps??[]}} as const;
}
