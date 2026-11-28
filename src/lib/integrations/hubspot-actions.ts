"use server";
import { redirect } from "next/navigation";
import { getBusinessUser } from "../business-access";
import { prisma } from "../db";
import { encryptString } from "../domain/crypto";
import { consumeSharedRateLimit } from "../domain/rate-limit-store";
import { readHubSpotCompanies } from "./hubspot";
async function admin(){
 const user=await getBusinessUser();
 if(user.roleKey!=="ORG_ADMIN")throw Error("Organization administrator required.");
 return user;
}
const notice=(message:string)=>"/admin?notice="+encodeURIComponent(message);
export async function connectHubSpotAction(form:FormData){
 const user=await admin();
 const token=String(form.get("token")??"").trim();
 const rate=await consumeSharedRateLimit(prisma,"hubspot-connect:"+user.id,5,600000);
 if(!rate.ok)redirect(notice("Connection attempts are paused briefly."));
 try{
  await readHubSpotCompanies(token);
  const encrypted=encryptString(token);
  await prisma.$transaction(async tx=>{
   const existing=await tx.externalCRMConnection.findUnique({where:{organizationId_provider:{organizationId:user.organizationId,provider:"hubspot"}}});
   if(existing) {
    await tx.practiceCrmMatch.updateMany({where:{organizationId:user.organizationId,connectionId:existing.id},data:{status:"ambiguous",note:"Connection changed. Verify this company against the new HubSpot portal before approving."}});
    await tx.externalCRMConnection.update({where:{id:existing.id},data:{status:"connected",credentialCiphertext:encrypted,lastSyncAt:null,lastSyncStatus:null}});
   } else await tx.externalCRMConnection.create({data:{organizationId:user.organizationId,provider:"hubspot",status:"connected",credentialCiphertext:encrypted}});
   await tx.auditLog.create({data:{organizationId:user.organizationId,actorId:user.id,action:"crm.hubspot.connected",entityType:"ExternalCRMConnection",entityId:user.organizationId,metadata:{provider:"hubspot"}}});
  });
 }catch{redirect(notice("HubSpot connection could not be verified. Check the company read scope and encryption configuration."));}
 redirect(notice("HubSpot company access verified. Review mappings before using CRM records."));
}
export async function disconnectHubSpotAction(){
 const user=await admin();
 await prisma.$transaction(async tx=>{
  await tx.externalCRMConnection.updateMany({where:{organizationId:user.organizationId,provider:"hubspot"},data:{status:"not_connected",credentialCiphertext:null,lastSyncAt:null,lastSyncStatus:null}});
  await tx.auditLog.create({data:{organizationId:user.organizationId,actorId:user.id,action:"crm.hubspot.disconnected",entityType:"ExternalCRMConnection",entityId:user.organizationId,metadata:{provider:"hubspot"}}});
 });
 redirect(notice("HubSpot disconnected from RepPilot. Revoke the token in HubSpot if no longer needed."));
}
