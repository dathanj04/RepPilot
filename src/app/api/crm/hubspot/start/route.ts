import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { getBusinessUser } from "@/lib/business-access";
import { encryptString } from "@/lib/domain/crypto";
import { appUrl } from "@/lib/permissions";
import { hubspotAuthorizeUrl, hubspotOAuthConfigured } from "@/lib/integrations/hubspot-oauth";
export async function GET(){
 const user=await getBusinessUser();
 if(user.roleKey!=="ORG_ADMIN"||!hubspotOAuthConfigured())redirect("/admin?notice=HubSpot%20OAuth%20is%20unavailable.");
 const state=randomBytes(32).toString("base64url");
 const store=await cookies();
 store.set("hubspot_oauth_state",encryptString(JSON.stringify({state,userId:user.id,organizationId:user.organizationId,expiresAt:Date.now()+600000})),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/api/crm/hubspot/callback",maxAge:600});
 redirect(hubspotAuthorizeUrl(state,new URL("/api/crm/hubspot/callback",appUrl()).toString()));
}
