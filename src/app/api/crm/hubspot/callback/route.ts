import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getBusinessUser } from "@/lib/business-access";
import { decryptString,encryptString } from "@/lib/domain/crypto";
import { appUrl } from "@/lib/permissions";
import { exchangeHubSpotToken } from "@/lib/integrations/hubspot-oauth";
import { readHubSpotCompanies } from "@/lib/integrations/hubspot";
import { prisma } from "@/lib/db";
import { consumeSharedRateLimit } from "@/lib/domain/rate-limit-store";
export async function GET(request:Request){
 const user=await getBusinessUser();
 if(user.roleKey!=="ORG_ADMIN")redirect("/admin");
 const store=await cookies(), raw=store.get("hubspot_oauth_state")?.value;
 store.set("hubspot_oauth_state","",{path:"/api/crm/hubspot/callback",maxAge:0,httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax"});
 const params=new URL(request.url).searchParams;
 try{
  const state=JSON.parse(decryptString(raw??""));
  const code=params.get("code");
  if(!code||code.length>4096||params.has("error")||state.state!==params.get("state")||state.userId!==user.id||state.organizationId!==user.organizationId||!Number.isFinite(state.expiresAt)||state.expiresAt<=Date.now())throw Error("Invalid state");
  const limit=await consumeSharedRateLimit(prisma,"hubspot-oauth:"+state.state,1,600000);
  if(!limit.ok)throw Error("Already used");
  const credentials=await exchangeHubSpotToken({code,redirectUri:new URL("/api/crm/hubspot/callback",appUrl()).toString()});
  await readHubSpotCompanies(credentials.accessToken);
  const encrypted=encryptString(JSON.stringify(credentials));
  await prisma.$transaction(async tx=>{
   const crm=await tx.externalCRMConnection.upsert({where:{organizationId_provider:{organizationId:user.organizationId,provider:"hubspot"}},create:{organizationId:user.organizationId,provider:"hubspot",status:"connected",credentialCiphertext:encrypted},update:{status:"connected",credentialCiphertext:encrypted,lastSyncAt:null,lastSyncStatus:null}});
   await tx.practiceCrmMatch.updateMany({where:{organizationId:user.organizationId,connectionId:crm.id},data:{status:"ambiguous",note:"Connection changed. Review mapping."}});
   await tx.auditLog.create({data:{organizationId:user.organizationId,actorId:user.id,action:"crm.hubspot.oauth_connected",entityType:"ExternalCRMConnection",entityId:crm.id,metadata:{provider:"hubspot"}}});
  });
 }catch{redirect("/admin?notice=HubSpot%20authorization%20could%20not%20be%20verified.");}
 redirect("/admin?notice=HubSpot%20OAuth%20connected.%20Review%20company%20mappings.");
}
