import "server-only";
import { prisma } from "../db";
import { decryptString,encryptString } from "../domain/crypto";
import { decodeHubSpotCredential,exchangeHubSpotToken } from "./hubspot-oauth";
export async function hubspotAccessToken(organizationId:string){
 const crm=await prisma.externalCRMConnection.findUnique({where:{organizationId_provider:{organizationId,provider:"hubspot"}}});
 if(crm?.status!=="connected"||!crm.credentialCiphertext)throw Error("HubSpot not connected.");
 const credential=decodeHubSpotCredential(decryptString(crm.credentialCiphertext));
 if(typeof credential==="string")return credential;
 if(credential.expiresAt>Date.now()+60000)return credential.accessToken;
 const next=await exchangeHubSpotToken({refreshToken:credential.refreshToken});
 if(next.portalId!==credential.portalId)throw Error("HubSpot portal mismatch.");
 const changed=await prisma.externalCRMConnection.updateMany({where:{id:crm.id,organizationId,status:"connected",credentialCiphertext:crm.credentialCiphertext},data:{credentialCiphertext:encryptString(JSON.stringify(next))}});
 if(changed.count!==1)throw Error("Connection changed; retry.");
 return next.accessToken;
}
