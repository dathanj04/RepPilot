import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes,createHash } from "node:crypto";
import { getBusinessUser } from "@/lib/business-access";
import { encryptString } from "@/lib/domain/crypto";
import { appUrl } from "@/lib/permissions";
import { salesforceConfigured,salesforceAuthorizeUrl } from "@/lib/integrations/salesforce";
export async function GET(){
 const user=await getBusinessUser();
 if(user.roleKey!=="ORG_ADMIN"||!salesforceConfigured())redirect("/admin?notice=Salesforce%20OAuth%20unavailable.");
 const state=randomBytes(32).toString("base64url"),verifier=randomBytes(48).toString("base64url");
 const store=await cookies();
 store.set("salesforce_oauth_state",encryptString(JSON.stringify({state,verifier,userId:user.id,organizationId:user.organizationId,expiresAt:Date.now()+600000})),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/api/crm/salesforce/callback",maxAge:600});
 redirect(salesforceAuthorizeUrl(state,new URL("/api/crm/salesforce/callback",appUrl()).toString(),createHash("sha256").update(verifier).digest("base64url")));
}
