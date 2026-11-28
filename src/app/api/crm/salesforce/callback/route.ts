import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getBusinessUser } from "@/lib/business-access";
import { decryptString,encryptString } from "@/lib/domain/crypto";
import { appUrl } from "@/lib/permissions";
import { exchangeSalesforce,readSalesforceAccounts } from "@/lib/integrations/salesforce";
import { prisma } from "@/lib/db";
import { consumeSharedRateLimit } from "@/lib/domain/rate-limit-store";
export async function GET(request:Request){
 const user=await getBusinessUser();
 if(user.roleKey!=="ORG_ADMIN")redirect("/admin");
 const store=await cookies(),raw=store.get("salesforce_oauth_state")?.value;
 store.set("salesforce_oauth_state","",{path:"/api/crm/salesforce/callback",maxAge:0,httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax"});
 const params=new URL(request.url).searchParams;
 try{
  const state=JSON.parse(decryptString(raw??""));
  const code=params.get("code");
  if(!code||code.length>4096||params.has("error")||state.state!==params.get("state")||state.userId!==user.id||state.organizationId!==user.organizationId||!Number.isFinite(state.expiresAt)||state.expiresAt<=Date.now()||typeof state.verifier!=="string")throw Error("Invalid state");
  if(!(await consumeSharedRateLimit(prisma,"salesforce-oauth:"+state.state,1,600000)).ok)throw Error("Already used");
  const credential=await exchangeSalesforce({code,verifier:state.verifier,redirectUri:new URL("/api/crm/salesforce/callback",appUrl()).toString()});
  await readSalesforceAccounts(credential);
  const encrypted=encryptString(JSON.stringify(credential));
  await prisma.$transaction(async tx=>{
   const crm=await tx.externalCRMConnection.upsert({where:{organizationId_provider:{organizationId:user.organizationId,provider:"salesforce"}},create:{organizationId:user.organizationId,provider:"salesforce",status:"connected",credentialCiphertext:encrypted},update:{status:"connected",credentialCiphertext:encrypted,lastSyncAt:null,lastSyncStatus:null}});
   await tx.practiceCrmMatch.updateMany({where:{organizationId:user.organizationId,connectionId:crm.id},data:{status:"ambiguous",note:"Connection changed. Review mapping."}});
   await tx.auditLog.create({data:{organizationId:user.organizationId,actorId:user.id,action:"crm.salesforce.connected",entityType:"ExternalCRMConnection",entityId:crm.id,metadata:{provider:"salesforce"}}});
  });
 }catch{redirect("/admin?notice=Salesforce%20authorization%20could%20not%20be%20verified.");}
 redirect("/admin/salesforce?notice=Salesforce%20connected.");
}
