"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getBusinessUser } from "../business-access";
import { prisma } from "../db";
import { consumeSharedRateLimit } from "../domain/rate-limit-store";
import { hubspotAccessToken } from "./hubspot-credentials";
import { readHubSpotCompany } from "./hubspot";
import { reviewedPractice, possiblePracticeDuplicates } from "../domain/crm-import";
const notice=(s:string)=>"/admin/hubspot?notice="+encodeURIComponent(s);
export async function importHubSpotCompanyAction(form:FormData){
 const user=await getBusinessUser();
 if(user.roleKey!=="ORG_ADMIN")throw Error("Administrator required.");
 const id=String(form.get("companyId")??"");
 if(form.get("approve")!=="on"||!/^\d{1,40}$/.test(id))redirect(notice("Review and approve the company before importing."));
 const rate=await consumeSharedRateLimit(prisma,"hubspot-import:"+user.id,15,600000);
 if(!rate.ok)redirect(notice("Import attempts temporarily paused."));
 let result:string;
 try{
  const token=await hubspotAccessToken(user.organizationId);
  const crm=await prisma.externalCRMConnection.findUniqueOrThrow({where:{organizationId_provider:{organizationId:user.organizationId,provider:"hubspot"}}});
  const company=await readHubSpotCompany(token,id);
  const data=reviewedPractice(company,String(form.get("specialty")??""));
  for(const key of ["name","street","city","state","zip"] as const)if(String(form.get(key)??"")!==data[key])throw Error("Company changed; review again.");
  result=await prisma.$transaction(async tx=>{
   const current=await tx.externalCRMConnection.findFirst({where:{id:crm.id,organizationId:user.organizationId,status:"connected",credentialCiphertext:crm.credentialCiphertext}});
   if(!current)throw Error("Connection changed.");
   const existing=await tx.practiceCrmMatch.findUnique({where:{connectionId_externalOrganizationId:{connectionId:crm.id,externalOrganizationId:id}}});
   if(existing?.accountId||existing?.status==="rejected")throw Error("Company already mapped or rejected.");
   const accounts=await tx.account.findMany({where:{organizationId:user.organizationId},select:{id:true,name:true,street:true,city:true,state:true,zip:true}});
   if(possiblePracticeDuplicates(data,accounts).length)throw Error("Potential duplicate.");
   const account=await tx.account.create({data:{...data,organizationId:user.organizationId,status:"ACTIVE"}});
   await tx.practiceCrmMatch.upsert({where:{connectionId_externalOrganizationId:{connectionId:crm.id,externalOrganizationId:id}},create:{organizationId:user.organizationId,connectionId:crm.id,externalOrganizationId:id,accountId:account.id,status:"approved",note:"Administrator reviewed company import."},update:{accountId:account.id,status:"approved",note:"Administrator reviewed company import."}});
   await tx.auditLog.create({data:{organizationId:user.organizationId,actorId:user.id,action:"crm.hubspot.company_imported",entityType:"Account",entityId:account.id,metadata:{companyId:id}}});
   return account.id;
  },{isolationLevel:"Serializable"});
 }catch{redirect(notice("Import blocked. Check for duplicates, existing mappings, changed company details or missing address fields."));}
 revalidatePath("/accounts");revalidatePath("/today");revalidatePath("/admin/hubspot");
 redirect("/accounts/"+result+"?notice=HubSpot%20company%20imported.%20Assign%20a%20representative%20and%20verify%20map%20coordinates.");
}
