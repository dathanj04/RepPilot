"use server";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {getCurrentUser} from "./auth";
import {isNativeShell} from "./native-shell";
import {withBillingLock} from "./billing-flow";
import {customerSubscriptions,stripeRequest} from "./stripe";
import {isPaidSubscription,subscriptionSeatLimit,type StripeSubscription} from "./domain/paid-access";
import {seatIncreaseParams} from "./team-seat-increase";
import {consumeSharedRateLimit} from "./domain/rate-limit-store";
import {prisma} from "./db";
export async function increaseTeamSeatsAction(form:FormData){
 const actor=await getCurrentUser();
 let message="";
 try{
  if(process.env.REPPILOT_TEAM_SEAT_UPDATES_ENABLED!=="true")throw Error("Contact billing support to change Team seat quantities.");
  if(actor.roleKey!=="ORG_ADMIN"||actor.isDemo||isNativeShell((await headers()).get("user-agent")))throw Error("Use the company administrator account in a web browser.");
  if(form.get("consent")!=="yes")throw Error("Confirm the new recurring cost and prorated payment.");
  if(!(await consumeSharedRateLimit(prisma,"team-seat-increase:"+actor.organizationId,5,60000)).ok)throw Error("Too many requests. Refresh and try again later.");
  message=await withBillingLock(actor.organizationId,async tx=>{
   const local=await tx.subscription.findUniqueOrThrow({where:{organizationId:actor.organizationId}});
   const customer=local.stripeCustomerId;
   if(!customer)throw Error("No verified subscription.");
   const live=await customerSubscriptions(customer);
   const active=live.data.filter(s=>isPaidSubscription(s,customer,actor.organizationId));
   if(active.length!==1)throw Error("Unable to identify one paid subscription. Contact support.");
   const s=active[0],expected=Number(form.get("expectedSeats")),key=String(form.get("planKey")||"");
   const {quantity,params}=seatIncreaseParams(s,customer,actor.organizationId,key,expected,form.get("seats"));
   const used=await tx.organizationMembership.count({where:{organizationId:actor.organizationId,user:{disabledAt:null}}});
   if(quantity<used)throw Error("Choose enough seats for active employees.");
   const idempotency="reppilot-seats-"+s.id+"-"+s.items.data[0].current_period_end+"-"+expected+"-"+quantity;
   const updated=await stripeRequest<StripeSubscription>("subscriptions/"+encodeURIComponent(s.id),params,idempotency);
   const confirmed=isPaidSubscription(updated,customer,actor.organizationId)&&!updated.pending_update&&subscriptionSeatLimit(updated)===quantity;
   await tx.auditLog.create({data:{organizationId:actor.organizationId,actorId:actor.id,action:"team.seats.increase",entityType:"StripeSubscription",entityId:s.id,metadata:{from:expected,to:quantity,confirmed}}});
   return confirmed?"Additional seats are available.":"Stripe has not confirmed the seat increase. Review payment in Manage subscription & card; do not submit again until resolved.";
  });
 }catch(e){redirect("/billing?error="+encodeURIComponent(e instanceof Error?e.message:"Seat update unavailable."));}
 redirect("/billing?seatUpdate="+encodeURIComponent(message));
}
