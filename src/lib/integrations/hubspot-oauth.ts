import { z } from "zod";
import { validHubSpotToken } from "./hubspot";
const tokenSchema=z.object({access_token:z.string().refine(validHubSpotToken),refresh_token:z.string().min(1).max(4096),expires_in:z.number().positive().max(86400),hub_id:z.number().int().positive(),scopes:z.array(z.string())});
export type HubSpotOAuthCredential={kind:"oauth";accessToken:string;refreshToken:string;expiresAt:number;portalId:number};
export function hubspotOAuthConfigured(){return Boolean(process.env.HUBSPOT_CLIENT_ID&&process.env.HUBSPOT_CLIENT_SECRET);}
export function hubspotAuthorizeUrl(state:string,redirectUri:string){
 const url=new URL("https://app.hubspot.com/oauth/authorize");
 url.search=new URLSearchParams({client_id:process.env.HUBSPOT_CLIENT_ID??"",redirect_uri:redirectUri,scope:"crm.objects.companies.read",state}).toString();
 return url.toString();
}
export async function exchangeHubSpotToken(grant:{code:string;redirectUri:string}|{refreshToken:string},request:typeof fetch=fetch):Promise<HubSpotOAuthCredential>{
 if(!hubspotOAuthConfigured())throw Error("HubSpot OAuth not configured.");
 const body=new URLSearchParams({client_id:process.env.HUBSPOT_CLIENT_ID!,client_secret:process.env.HUBSPOT_CLIENT_SECRET!,...("code" in grant?{grant_type:"authorization_code",code:grant.code,redirect_uri:grant.redirectUri}:{grant_type:"refresh_token",refresh_token:grant.refreshToken})});
 const response=await request("https://api.hubapi.com/oauth/2026-03/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("HubSpot authorization could not be verified.");
 const data=tokenSchema.parse(await response.json());
 if(!data.scopes.includes("crm.objects.companies.read"))throw Error("Company read permission missing.");
 return {kind:"oauth",accessToken:data.access_token,refreshToken:data.refresh_token,expiresAt:Date.now()+data.expires_in*1000,portalId:data.hub_id};
}
export function decodeHubSpotCredential(raw:string):HubSpotOAuthCredential|string{
 if(validHubSpotToken(raw))return raw;
 const data=z.object({kind:z.literal("oauth"),accessToken:z.string().refine(validHubSpotToken),refreshToken:z.string().min(1).max(4096),expiresAt:z.number().finite(),portalId:z.number().int().positive()}).parse(JSON.parse(raw));
 return data;
}
