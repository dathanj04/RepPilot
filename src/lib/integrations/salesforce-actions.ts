"use server";
import { redirect } from "next/navigation";
import { getBusinessUser } from "../business-access";
import { prisma } from "../db";
export async function disconnectSalesforceAction(){
 const user=await getBusinessUser();
 if(user.roleKey!=="ORG_ADMIN")throw Error("Administrator required.");
 await prisma.$transaction(async tx=>{
  const crm=await tx.externalCRMConnection.findUnique({where:{organizationId_provider:{organizationId:user.organizationId,provider:"salesforce"}}});
  if(!crm)return;
  await tx.externalCRMConnection.update({where:{id:crm.id},data:{status:"not_connected",credentialCiphertext:null,lastSyncAt:null,lastSyncStatus:null}});
  await tx.practiceCrmMatch.updateMany({where:{organizationId:user.organizationId,connectionId:crm.id},data:{status:"ambiguous",note:"Connection disconnected. Review before reuse."}});
  await tx.auditLog.create({data:{organizationId:user.organizationId,actorId:user.id,action:"crm.salesforce.disconnected",entityType:"ExternalCRMConnection",entityId:crm.id,metadata:{provider:"salesforce"}}});
 });
 redirect("/admin/salesforce?notice=Disconnected%20locally.%20Revoke%20access%20in%20Salesforce%20separately.");
}
