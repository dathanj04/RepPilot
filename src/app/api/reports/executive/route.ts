import {getBusinessUser} from "@/lib/business-access";
import {canViewTeam} from "@/lib/permissions";
import {loadExecutiveDashboard} from "@/lib/services/executive-dashboard";
import {csvCell} from "@/lib/domain/spending";
export async function GET(request:Request){
 const user=await getBusinessUser().catch(()=>null);
 if(!user||!canViewTeam(user.roleKey))return new Response("Forbidden",{status:403});
 const r=await loadExecutiveDashboard(user.organizationId,new URL(request.url).searchParams.get("period"));
 const header=["Scope","Name","Activity start UTC","As of UTC","Active accounts current","Covered accounts current","Coverage percent current","Due for review current","Unassigned current","Recorded physical visits","Completed lunch bookings","Overdue tasks current","Follow-up completion percent","Eligible due tasks"];
 const row=(scope:string,name:string,m:typeof r.total)=>[scope,name,r.start.toISOString(),r.now.toISOString(),m.accounts,m.covered,m.coverage?.toFixed(2)??"",m.due,m.unassigned,m.visits,m.lunches,m.overdue,m.followUpRate?.toFixed(2)??"",m.followUpEligible];
 const rows=[header,row("Organization","Organization total",r.total),...r.regions.map(m=>row("Region",m.name,m)),...r.representatives.map(m=>row("Representative",m.name,m))];
 const csv=rows.map(row=>row.map(v=>csvCell(String(v))).join(",")).join("\r\n");
 return new Response("\uFEFF"+csv,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="reppilot-executive-'+r.period+'.csv"',"Cache-Control":"private, no-store"}});
}
