"use server";
import {redirect} from "next/navigation";
import {requireBusinessUser} from "@/lib/auth";
import {prisma} from "@/lib/db";
import {canEditTeamRecords} from "@/lib/permissions";
import {createLunchCalendarIcs} from "@/lib/domain/lunch-calendar";
import {deliverEmail} from "@/lib/email/send";
export async function emailOwnCalendar(form:FormData){
 const user=await requireBusinessUser();
 const id=String(form.get("bookingId")??"");
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))redirect("/lunches");
 const booking=await prisma.lunchBooking.findFirst({where:{id,organizationId:user.organizationId,...(!canEditTeamRecords(user.roleKey)?{representativeId:user.id}:{}),status:{in:["SCHEDULED","CONFIRMED"]}},include:{account:true}});
 if(!booking)redirect("/lunches");
 let notice="Calendar email could not be sent. Please try again or contact support.";
 try{
  const ics=createLunchCalendarIcs({id,officeName:booking.account.name,purpose:booking.purpose,startsAt:booking.slotStartsAt,endsAt:booking.slotEndsAt,updatedAt:booking.updatedAt,location:[booking.account.street,booking.account.city,booking.account.state,booking.account.zip].filter(Boolean).join(", "),attendeeCount:booking.confirmedAttendees??booking.expectedAttendees,confirmed:booking.status==="CONFIRMED"});
  const delivery=await deliverEmail({organizationId:user.organizationId,to:user.email,subject:"RepPilot calendar file",html:"<p>Open the attached calendar file to save your educational lunch.</p>",text:"Open the attached calendar file to save your educational lunch.",idempotencyKey:`calendar-self:${id}:${user.id}:${booking.updatedAt.getTime()}:${Math.floor(Date.now()/86400000)}`,attachments:[{filename:`reppilot-lunch-${id}.ics`,content:Buffer.from(ics).toString("base64"),content_type:"text/calendar"}]});
  if(delivery.status==="sent")notice="Calendar email accepted by the email provider. Check your inbox (and spam folder).";
  else if(delivery.status==="sending")notice="Calendar email is already being processed.";
 }catch{/* Do not expose provider details or customer data. */}
 redirect(`/lunches/${id}?notice=${encodeURIComponent(notice)}`);
}
