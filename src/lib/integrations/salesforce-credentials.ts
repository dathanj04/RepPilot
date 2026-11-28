import "server-only";
import { z } from "zod";
import { prisma } from "../db";
import { decryptString,encryptString } from "../domain/crypto";
import { exchangeSalesforce,readSalesforceAccounts,readSalesforcePractice,SalesforceSessionExpired,salesforceInstance } from "./salesforce";
const schema=z.object({accessToken:z.string().min(20).max(4096),refreshToken:z.string().min(1).max(4096),instance:z.string()});
export async function salesforceCompanyPage(organizationId:string,cursor?:string){
 const crm=await prisma.externalCRMConnection.findUnique({where:{organizationId_provider:{organizationId,provider:"salesforce"}}});
 if(crm?.status!=="connected"||!crm.credentialCiphertext)throw Error("Salesforce is not connected.");
 const credential=schema.parse(JSON.parse(decryptString(crm.credentialCiphertext)));
 try{return await readSalesforceAccounts(credential,cursor);}catch{
  const next=await exchangeSalesforce({refreshToken:credential.refreshToken});
  if(salesforceInstance(next.instance)!==salesforceInstance(credential.instance))throw Error("Salesforce instance changed. Reconnect.");
  const changed=await prisma.externalCRMConnection.updateMany({where:{id:crm.id,organizationId,status:"connected",credentialCiphertext:crm.credentialCiphertext},data:{credentialCiphertext:encryptString(JSON.stringify(next))}});
  if(changed.count!==1)throw Error("Connection changed. Retry.");
  return readSalesforceAccounts(next,cursor);
 }
}

export async function salesforcePractice(organizationId:string,id:string){
 const crm=await prisma.externalCRMConnection.findUnique({where:{organizationId_provider:{organizationId,provider:"salesforce"}}});
 if(crm?.status!=="connected"||!crm.credentialCiphertext)throw Error("Salesforce not connected.");
 const credential=schema.parse(JSON.parse(decryptString(crm.credentialCiphertext)));
 try{return {company:await readSalesforcePractice(credential,id),connectionId:crm.id,ciphertext:crm.credentialCiphertext};}
 catch(error){
  if(!(error instanceof SalesforceSessionExpired))throw error;
  const next=await exchangeSalesforce({refreshToken:credential.refreshToken});
  if(salesforceInstance(next.instance)!==salesforceInstance(credential.instance))throw Error("Salesforce instance changed.");
  const ciphertext=encryptString(JSON.stringify(next));
  const changed=await prisma.externalCRMConnection.updateMany({where:{id:crm.id,organizationId,status:"connected",credentialCiphertext:crm.credentialCiphertext},data:{credentialCiphertext:ciphertext}});
  if(changed.count!==1)throw Error("Connection changed. Retry.");
  return {company:await readSalesforcePractice(next,id),connectionId:crm.id,ciphertext};
 }
}
