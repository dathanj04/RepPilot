import "server-only";
import { prisma } from "../db";
import { lunchAnalytics } from "../domain/lunch-analytics";
export function lunchPeriod(value:unknown,now:Date){
 const period=value==="quarter"||value==="year"?value:"month";
 const year=now.getUTCFullYear(),month=now.getUTCMonth();
 const first=period==="year"?0:period==="quarter"?Math.floor(month/3)*3:month;
 const span=period==="year"?12:period==="quarter"?3:1;
 return {period,start:new Date(Date.UTC(year,first,1)),end:new Date(Date.UTC(year,first+span,1))};
}
export async function loadLunchAnalytics(organizationId:string,period:unknown,now=new Date()){
 const range=lunchPeriod(period,now);
 const [bookings,members]=await Promise.all([
 prisma.lunchBooking.findMany({where:{organizationId,slotStartsAt:{gte:range.start,lt:range.end}},select:{id:true,representativeId:true,accountId:true,status:true,slotStartsAt:true,slotEndsAt:true,confirmedAttendees:true,spending:{where:{organizationId,occurredOn:{lte:now}},select:{kind:true,amountCents:true,attendeeCount:true}},tasks:{where:{organizationId},select:{status:true,dueDate:true,completedAt:true}}}}),
 prisma.organizationMembership.findMany({where:{organizationId},select:{userId:true,user:{select:{name:true}}}})
 ]);
 const metrics=lunchAnalytics(bookings,now,range.start,range.end);
 const names=new Map(members.map(m=>[m.userId,m.user.name]));
 return {...range,...metrics,representatives:metrics.representatives.map(m=>({...m,name:names.get(m.id)??"Former team member"})).sort((a,b)=>a.name.localeCompare(b.name))};
}
