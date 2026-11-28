import {getBusinessUser} from "@/lib/business-access";
import {canViewTeam} from "@/lib/permissions";
import {loadLunchAnalytics} from "@/lib/services/lunch-analytics";
import {csvCell} from "@/lib/domain/spending";
export async function GET(request:Request){
 const user=await getBusinessUser().catch(()=>null);
 if(!user||!canViewTeam(user.roleKey))return new Response("Forbidden",{status:403});
 const report=await loadLunchAnalytics(user.organizationId,new URL(request.url).searchParams.get("period"));
 const header=["Representative","Period start UTC","Period end exclusive UTC","Completed","Upcoming","Canceled","Other","Unique completed practices","Recorded spend USD","Completed with recorded cost","Average recorded cost USD","Confirmed headcount","Events with confirmed headcount","Open linked tasks","Overdue linked tasks","Completed linked tasks"];
 const row=(name:string,m:typeof report.summary)=>[name,report.start.toISOString(),report.end.toISOString(),m.completed,m.upcoming,m.canceled,m.other,m.uniquePractices,(m.totalRecordedCents/100).toFixed(2),m.completedWithCost,m.averageRecordedCostCents===null?"":(m.averageRecordedCostCents/100).toFixed(2),m.confirmedHeadcountEvents?m.confirmedHeadcount:"",m.confirmedHeadcountEvents,m.openFollowUps,m.overdueFollowUps,m.completedFollowUps];
 const csv=[header,row("Organization total",report.summary),...report.representatives.map(m=>row(m.name,m))].map(r=>r.map(v=>csvCell(String(v))).join(",")).join("\r\n");
 return new Response("\uFEFF"+csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="reppilot-lunch-analytics-'+report.period+'.csv"',"Cache-Control":"private, no-store"}});
}
