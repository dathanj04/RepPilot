"use server";
import {getCurrentUser} from "./auth";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {withBillingLock} from "./billing-flow";
import {customerSubscriptions} from "./stripe";
import {isPaidSubscription,isTeamPlan,planKeyForPriceId,subscriptionSeatLimit} from "./domain/paid-access";
const roles=["REP","MANAGER","COMPLIANCE_ADMIN","ORG_ADMIN"];
export async function updateTeamMemberAction(form:FormData){
 const actor=await getCurrentUser();
 if(actor.roleKey!=="ORG_ADMIN")redirect("/admin?notice=Only%20administrators%20manage%20members.");
 try{
 await withBillingLock(actor.organizationId,async tx=>{
  const member=await tx.organizationMembership.findFirst({where:{id:String(form.get("memberId")||""),organizationId:actor.organizationId},include:{role:true,user:true}});
  if(!member||member.userId===actor.id||!roles.includes(member.role.key))throw Error("This member cannot be changed.");
  const sub=await tx.subscription.findUniqueOrThrow({where:{organizationId:actor.organizationId}});
  if(member.userId===sub.billingPayerUserId)throw Error("Transfer billing ownership through support before changing the payer.");
  const op=String(form.get("operation"));
  if(op==="role"){
   const key=String(form.get("role"));if(!roles.includes(key))throw Error("Choose an organization role.");
   const role=await tx.role.findUniqueOrThrow({where:{key}});
   await tx.organizationMembership.update({where:{id:member.id},data:{roleId:role.id}});
   await tx.user.update({where:{id:member.userId},data:{sessionVersion:{increment:1}}});
  }else if(op==="disable"||op==="restore"){
   if(await tx.organizationMembership.count({where:{userId:member.userId}})!==1)throw Error("Contact support to change access for a multi-workspace member.");
   if(op==="restore"){
    if(!member.user.disabledAt)return;
    if(!sub.stripeCustomerId)throw Error("Purchase Team seats first.");
    const live=await customerSubscriptions(sub.stripeCustomerId);
    const paid=live.data.find(s=>isPaidSubscription(s,sub.stripeCustomerId!,actor.organizationId)&&isTeamPlan(planKeyForPriceId(s.items.data[0].price.id)));
    const used=await tx.organizationMembership.count({where:{organizationId:actor.organizationId,user:{disabledAt:null}}});
    if(!paid||used>=subscriptionSeatLimit(paid))throw Error("No purchased seat is available.");
   }else if(member.user.disabledAt)return;
   await tx.user.update({where:{id:member.userId},data:{disabledAt:op==="disable"?new Date():null,sessionVersion:{increment:1}}});
  }else throw Error("Unknown member action.");
  await tx.auditLog.create({data:{organizationId:actor.organizationId,actorId:actor.id,action:"team.member."+op,entityType:"OrganizationMembership",entityId:member.id}});
 });
 }catch(e){redirect("/admin?notice="+encodeURIComponent(e instanceof Error?e.message:"Member update failed."));}
 revalidatePath("/admin");redirect("/admin?notice=Team%20member%20updated.");
}
