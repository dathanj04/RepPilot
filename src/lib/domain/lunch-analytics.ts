type Booking={id:string;representativeId:string;accountId:string;status:string;slotStartsAt:Date;slotEndsAt:Date;confirmedAttendees:number|null;spending:{kind:string;amountCents:number;attendeeCount:number|null}[];tasks:{status:string;dueDate:Date|null;completedAt:Date|null}[]};
export function lunchAnalytics(bookings:Booking[],now:Date,start:Date,end:Date){
 const rows=bookings.filter(b=>b.slotStartsAt>=start&&b.slotStartsAt<end);
 const summarize=(list:Booking[])=>{
  const completed=list.filter(b=>b.status==="COMPLETED"&&b.slotEndsAt<=now);
  const canceled=list.filter(b=>b.status==="CANCELED");
  const upcoming=list.filter(b=>b.slotStartsAt>=now&&["CONFIRMED","SCHEDULED"].includes(b.status));
  const recorded=(b:Booking)=>b.spending.filter(s=>s.kind==="recorded"&&Number.isSafeInteger(s.amountCents)&&s.amountCents>=0);
  const withCost=completed.filter(b=>recorded(b).length>0);
  const totalRecordedCents=list.reduce((sum,b)=>sum+recorded(b).reduce((n,s)=>n+s.amountCents,0),0);
  const completedRecordedCents=withCost.reduce((sum,b)=>sum+recorded(b).reduce((n,s)=>n+s.amountCents,0),0);
  const tasks=completed.flatMap(b=>b.tasks);
  const confirmed=completed.filter(b=>b.confirmedAttendees!==null&&b.confirmedAttendees>=0);
  return {bookings:list.length,completed:completed.length,canceled:canceled.length,upcoming:upcoming.length,other:list.length-completed.length-canceled.length-upcoming.length,uniquePractices:new Set(completed.map(b=>b.accountId)).size,totalRecordedCents,completedWithCost:withCost.length,averageRecordedCostCents:withCost.length?Math.round(completedRecordedCents/withCost.length):null,confirmedHeadcount:confirmed.reduce((n,b)=>n+(b.confirmedAttendees??0),0),confirmedHeadcountEvents:confirmed.length,openFollowUps:tasks.filter(t=>t.status==="OPEN").length,overdueFollowUps:tasks.filter(t=>t.status==="OPEN"&&t.dueDate&&t.dueDate<now).length,completedFollowUps:tasks.filter(t=>t.status==="DONE"&&t.completedAt&&t.completedAt<=now).length};
 };
 return {summary:summarize(rows),representatives:[...new Set(rows.map(b=>b.representativeId))].map(id=>({id,...summarize(rows.filter(b=>b.representativeId===id))}))};
}
