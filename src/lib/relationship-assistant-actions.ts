"use server";
import {getBusinessUser} from "./business-access";
import {accountEditScope} from "./permissions";
import {prisma} from "./db";
import {parseOrgSettings} from "./org-settings";
import {consumeSharedRateLimit} from "./domain/rate-limit-store";
import {relationshipIntelligence} from "./domain/relationship-intelligence";
import {inferAssistantIntent,relationshipAnswer} from "./domain/relationship-assistant";
import {PHYSICAL_VISIT_TYPES} from "./domain/catalog";
export async function askRelationshipAssistant(accountId:string,question:string){
 const user=await getBusinessUser();
 if(typeof accountId!=="string"||typeof question!=="string"||!question.trim()||question.length>300)return {error:"Choose an account and a question of up to 300 characters."};
 if(!(await consumeSharedRateLimit(prisma,"relationship-assistant:"+user.id,30,600000)).ok)return {error:"Too many requests. Try again later."};
 const account=await prisma.account.findFirst({where:{id:accountId,...accountEditScope(user),status:"ACTIVE"},select:{id:true,lastVisitAt:true,visitFrequencyDays:true,contacts:{select:{id:true}},interactions:{select:{type:true,outcome:true,occurredAt:true,userId:true,completedActivities:true},orderBy:{occurredAt:"desc"}},tasks:{where:{status:"OPEN"},select:{title:true,dueDate:true},orderBy:{dueDate:"asc"}},lunches:{select:{status:true,slotStartsAt:true}}}});
 if(!account)return {error:"Account unavailable."};
 const org=await prisma.organization.findUniqueOrThrow({where:{id:user.organizationId},select:{settings:true}});
 const settings=parseOrgSettings(org.settings);
 const intent=inferAssistantIntent(question);
 if(!intent)return {error:"Ask about this practice’s last visit, open follow-ups, recent engagement, recommended next action or referral data availability."};
 const now=new Date();
 const metrics=relationshipIntelligence({now,lastVisitAt:account.lastVisitAt,visitFrequencyDays:account.visitFrequencyDays,defaultDays:settings.staleBriefingDays,interactions:account.interactions,tasks:account.tasks,lunches:account.lunches,contactCount:account.contacts.length});
 const lastVisit=account.interactions.find(i=>i.occurredAt<=now&&PHYSICAL_VISIT_TYPES.has(i.type)&&(i.outcome==="completed"||i.outcome===null))??null;
 return relationshipAnswer(intent,{metrics,lastVisit,tasks:account.tasks,timezone:user.timezone});
}
