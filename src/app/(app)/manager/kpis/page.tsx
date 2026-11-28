import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {requireBusinessUser} from "@/lib/auth";
import {canViewTeam,canEditTeamRecords} from "@/lib/permissions";
import {loadManagementKpis} from "@/lib/services/management-kpis";
import {kpiMetrics} from "@/lib/domain/management-kpis";
import {saveKpiAction} from "@/lib/kpi-actions";
import {KpiEditor} from "@/components/manager/kpi-editor";
export const instant=false;
export const metadata={title:"Management KPIs"};
export default async function KpisPage({searchParams}:{searchParams:Promise<{id?:string;notice?:string;scope?:string}>}){
 await connection();
 const user=await requireBusinessUser();if(!canViewTeam(user.roleKey))notFound();
 const {id,notice,scope}=await searchParams;
 const report=await loadManagementKpis(user.organizationId);
 const editable=canEditTeamRecords(user.roleKey);
 const selected=report.results.find(r=>r.goal.id===id)?.goal;
 const rows=report.results.filter(r=>!scope||r.goal.scope===scope);
 return <div className="mx-auto max-w-5xl space-y-4 px-4 py-5">
 <Link href="/manager" className="text-sm underline">Team dashboard</Link><h1 className="text-2xl font-semibold">Management KPIs</h1>
 <p className="text-sm text-slate-500">Current UTC calendar day, Monday-start week or month. Goals are independent and not prorated. Coverage is a current snapshot based on assigned account cadence; regional and territory results use current account geography.</p>
 {notice?<p role="status" className="rounded-xl bg-white p-3">{notice}</p>:null}
 <div className="flex flex-wrap gap-2">{["","organization","region","territory","representative"].map(s=><Link key={s} href={"/manager/kpis"+(s?"?scope="+s:"")} className={"rounded-full px-3 py-2 text-sm "+((scope??"")===s?"bg-[#10263E] text-white":"border")}>{s||"All goals"}</Link>)}</div>
 <div className="grid gap-3 sm:grid-cols-2">{rows.map(r=>{const g=r.goal,m=r.measurement,pct=g.metric==="coverage"||g.metric==="followUps";return <section key={g.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200"><p className="text-xs text-slate-500">{r.scopeName} · {g.period}</p><h2 className="font-semibold">{kpiMetrics[g.metric]}</h2><p className="mt-2 text-2xl">{m.actual===null?"Unavailable":m.actual.toLocaleString("en-US",{maximumFractionDigits:1})+(pct?"%":"")} <span className="text-sm text-slate-500">/ {g.target}{pct?"%":""}</span></p>{m.attainment!==null?<progress className="mt-2 w-full accent-emerald-600" max={100} value={Math.min(100,m.attainment)} aria-label="Goal attainment"/>:null}<p className="text-xs text-slate-500">{m.attainment===null?"No eligible data":m.attainment+"% of goal"}{m.denominator!==null?" · "+m.denominator+" eligible records":""}</p>{editable?<div className="mt-3 flex gap-3"><Link className="text-sm underline" href={"/manager/kpis?id="+g.id}>Edit</Link><form action={saveKpiAction}><input type="hidden" name="id" value={g.id}/><button name="operation" value="remove" className="text-sm underline">Remove goal</button></form></div>:null}</section>;})}</div>
 {!rows.length?<p className="text-sm text-slate-500">No configured goals in this view.</p>:null}
 {editable?<><Link href="/manager/kpis" className="text-sm underline">New goal</Link><KpiEditor key={selected?.id??"new"} goal={selected} territories={report.territories} members={report.members}/></>:null}
 </div>;
}
