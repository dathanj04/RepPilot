import "server-only";
import { prisma } from "../db";
import { referralIntelligence } from "../domain/referral-intelligence";
export async function loadReferralIntelligence(organizationId:string,accountId:string,now=new Date()){
 const [snapshots,mappings,connections]=await Promise.all([
  prisma.crmReferralSnapshot.findMany({where:{organizationId,accountId},orderBy:{syncedAt:"desc"},take:100}),
  prisma.practiceCrmMatch.findMany({where:{organizationId,accountId},select:{connectionId:true,externalOrganizationId:true,status:true,updatedAt:true}}),
  prisma.externalCRMConnection.findMany({where:{organizationId},select:{id:true,provider:true,status:true,lastSyncStatus:true,lastSyncAt:true,updatedAt:true,credentialCiphertext:true}}),
 ]);
 return referralIntelligence({now,snapshots,mappings,connections});
}
