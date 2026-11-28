"use server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/db";
import {consumeSharedRateLimit} from "@/lib/domain/rate-limit-store";
import {prospectSchema,parseNpiProspects} from "@/lib/domain/npi-prospect";
export async function researchProspectAction(input:unknown){
 const user=await getCurrentUser(),parsed=prospectSchema.safeParse(input);
 if(!parsed.success)return {candidates:[],message:"Complete US practice address required."};
 if(!(await consumeSharedRateLimit(prisma,"npi-prospect:"+user.organizationId,30,3600000)).ok)return {candidates:[],message:"Registry lookup limit reached. Try later."};
 const p=parsed.data;
 const q=new URLSearchParams({version:"2.1",enumeration_type:"NPI-2",organization_name:p.name,city:p.city,state:p.state,postal_code:p.zip.slice(0,5),address_purpose:"LOCATION",limit:"30"});
 try{
 const response=await fetch("https://npiregistry.cms.hhs.gov/api/?"+q,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("Registry unavailable");
 const body=await response.json();
 if(body.Errors||!Array.isArray(body.results))return {candidates:[],message:"Registry did not return usable records."};
 const candidates=parseNpiProspects(body,p);
 return {candidates,message:candidates.length?"Review candidate identities before using any details. NPI registration does not verify licensure or affiliation.":"No address-matched organization records found. Try the public registry using the legal business name."};
 }catch{return {candidates:[],message:"CMS registry unavailable. Try again later."};}
}
