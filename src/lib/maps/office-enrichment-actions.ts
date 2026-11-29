"use server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { accountEditScope } from "@/lib/permissions";
import { lookupPublicOfficePhone } from "./office-enrichment";
import { revalidatePath } from "next/cache";
import { searchPlaces } from "./service";
import { safeWebsiteUrl } from "@/lib/domain/urls";
import { consumeSharedRateLimit } from "@/lib/domain/rate-limit-store";

export async function researchSavedOfficeAction(id:string) {
  const user=await getCurrentUser();
  if(typeof id!=="string" || id.length>100) return {message:"Invalid office.",phone:null,websites:[] as string[],phones:[] as string[]};
  const account=await prisma.account.findFirst({where:{id,...accountEditScope(user)}});
  if(!account || account.isDemo) return {message:"Office research is unavailable for this account.",phone:null,websites:[],phones:[]};
  const registry=account.phone?.trim()?null:await lookupPublicOfficePhone(account,user.organizationId);
  let saved=false;
  if(registry) {
    saved=await prisma.$transaction(async tx=>{
      const changed=await tx.account.updateMany({where:{id,...accountEditScope(user),name:account.name,street:account.street,city:account.city,state:account.state,zip:account.zip,OR:[{phone:null},{phone:""}]},data:{phone:registry.phone}});
      if(changed.count!==1)return false;
      await tx.auditLog.create({data:{organizationId:user.organizationId,actorId:user.id,action:"account.enriched",entityType:"Account",entityId:id,metadata:{source:registry.source,npi:registry.npi,fields:["phone"]}}});
      return true;
    });
    if(saved)revalidatePath("/accounts/"+id);
  }
  const norm=(v:string)=>v.toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\broad\b/g,"rd").replace(/\bstreet\b/g,"st").replace(/\bboulevard\b/g,"blvd").replace(/\s+/g," ").trim();
  let websites:string[]=[],phones:string[]=[];
  if((await consumeSharedRateLimit(prisma,"office-listing:"+user.organizationId,30,3600000)).ok){
    try{
      const result=await searchPlaces({query:[account.name,account.street,account.city,account.state,account.zip].join(" ").slice(0,120),bias:account.latitude!=null&&account.longitude!=null?{lat:account.latitude,lng:account.longitude}:null});
      if(result.status==="ok"){
        const matches=result.value.filter(x=>norm(x.name)===norm(account.name)&&norm(x.street)===norm(account.street)&&norm(x.city)===norm(account.city)&&x.state===account.state&&x.zip.slice(0,5)===account.zip.slice(0,5));
        if(matches.length===1){websites=(matches[0].preview?.websites??[]).flatMap(w=>{const u=safeWebsiteUrl(w);return u?[u]:[]});phones=(matches[0].preview?.phones??[]);}
      }
    }catch{/* optional listing lookup */}
  }
  return {message:saved?"Registry phone saved. Review any listing details below.":"No new registry phone saved. Review available listing details or search the official website.",phone:saved?registry!.phone:null,websites,phones};
}
