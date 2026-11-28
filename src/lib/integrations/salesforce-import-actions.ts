"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getBusinessUser } from "../business-access";
import { prisma } from "../db";
import { consumeSharedRateLimit } from "../domain/rate-limit-store";
import { salesforcePractice } from "./salesforce-credentials";
import { reviewedPractice, possiblePracticeDuplicates } from "../domain/crm-import";
const notice=(s:string)=>"/admin/salesforce?notice="+encodeURIComponent(s);
export async function importSalesforceCompanyAction(form:FormData){
 const user=await getBusinessUser();
 if(user.roleKey!=="ORG_ADMIN")throw Error("Administrator required.");
 const id=String(form.get("companyId")??"");
 if(form.get("approve")!=="on"||!/^[a-zA-Z0-9]{18}$/.test(id))redirect(notice("Review and approve the company before importing."));
 const rate=await consumeSharedRateLimit(prisma,"salesforce-import:"+user.id,15,600000);
 if(!rate.ok)redirect(notice("Import attempts temporarily paused."));
 let result:string;
 try{
  const {company,connectionId,ciphertext}=await salesforcePractice(user.organizationId,id);
  const data=reviewedPractice(company,String(form.get("specialty")??""));
  for(const key of ["name","street","city","state","zip"] as const)if(String(form.get(key)??"")!==data[key])throw Error("Company changed; review again.");
  result=await prisma.$transaction(async tx=>{
   const current=await tx.externalCRMConnection.findFirst({where:{id:connectionId,organizationId:user.organizationId,status:"connected",credentialCiphertext:ciphertext}});
   if(!current)throw Error("Connection changed.");
   const existing=await tx.practiceCrmMatch.findUnique({where:{connectionId_externalOrganizationId:{connectionId:connectionId,externalOrganizationId:id}}});
   if(existing?.accountId||existing?.status==="rejected")throw Error("Company already mapped or rejected.");
   const accounts=await tx.account.findMany({where:{organizationId:user.organizationId},select:{id:true,name:true,street:true,city:true,state:true,zip:true}});
   if(possiblePracticeDuplicates(data,accounts).length)throw Error("Potential duplicate.");
   const account=await tx.account.create({data:{...data,organizationId:user.organizationId,status:"ACTIVE"}});
   await tx.practiceCrmMatch.upsert({where:{connectionId_externalOrganizationId:{connectionId:connectionId,externalOrganizationId:id}},create:{organizationId:user.organizationId,connectionId:connectionId,externalOrganizationId:id,accountId:account.id,status:"approved",note:"Administrator reviewed company import."},update:{accountId:account.id,status:"approved",note:"Administrator reviewed company import."}});
   await tx.auditLog.create({data:{organizationId:user.organizationId,actorId:user.id,action:"crm.salesforce.company_imported",entityType:"Account",entityId:account.id,metadata:{companyId:id}}});
   return account.id;
  },{isolationLevel:"Serializable"});
 }catch{redirect(notice("Import blocked. Check for duplicates, existing mappings, changed company details or missing address fields."));}
 revalidatePath("/accounts");revalidatePath("/today");revalidatePath("/admin/salesforce");
 redirect("/accounts/"+result+"?notice=Salesforce%20company%20imported.%20Assign%20a%20representative%20and%20verify%20map%20coordinates.");
}
