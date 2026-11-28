import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {requireBusinessUser} from "@/lib/auth";
import {canViewTeam} from "@/lib/permissions";
import {loadExecutiveDashboard} from "@/lib/services/executive-dashboard";
import {activityForecast} from "@/lib/domain/activity-forecast";
export const instant=false;
export default async function ForecastPage({searchParams}:{searchParams:Promise<{reps?:string;visits?:string;days?:string;target?:string}>}){
 await connection();const user=await requireBusinessUser();if(!canViewTeam(user.roleKey))notFound();
 const q=await searchParams;const r=await loadExecutiveDashboard(user.organizationId,"month");
 const end=new Date(Date.UTC(r.now.getUTCFullYear(),r.now.getUTCMonth()+1,1));
 const totalDays=(+end-+r.start)/86400000,elapsedDays=(+r.now-+r.start)/86400000;
 const n=(v:string|undefined,max:number)=>Math.min(max,Math.max(0,Math.floor(Number(v)||0)));
 const reps=n(q.reps,10000),visits=n(q.visits,100),days=n(q.days,Math.ceil(totalDays-elapsedDays)),target=q.target?n(q.target,10000000):null;
 const f=activityForecast({observed:r.total.visits,elapsedDays,totalDays,target,reps,visitsPerDay:visits,remainingWorkdays:days});
 return <main className="mx-auto max-w-3xl space-y-4 p-4"><Link href="/manager" className="underline">Team dashboard</Link><h1 className="text-2xl font-semibold">Activity forecasting</h1><p className="text-sm text-slate-500">{f.assumption} Forecast withheld until seven elapsed days. UTC month.</p><section className="rounded-xl border bg-white p-4"><p>Recorded physical visits: {r.total.visits}</p><p>Projected month-end visits: {f.projected??"Insufficient elapsed time"}</p></section><form className="grid gap-3 rounded-xl border bg-white p-4"><h2 className="font-semibold">Capacity scenario</h2>{[["reps","Participating representatives",reps,10000],["visits","Visits per representative per workday",visits,100],["days","Remaining workdays",days,Math.ceil(totalDays-elapsedDays)],["target","Optional monthly visit target",target??"",10000000]].map(([key,label,value,max])=><label key={key} className="grid gap-1 text-sm">{label}<input name={String(key)} type="number" min="0" max={max} defaultValue={value} className="rounded-lg border p-2"/></label>)}<button className="rounded-lg bg-[#10263E] p-3 text-white">Calculate scenario</button></form><section className="rounded-xl border bg-white p-4"><p>Additional scenario capacity: {f.capacity}</p><p>Scenario total: {f.scenarioTotal}</p><p>Visits remaining to target: {f.targetGap??"No target entered"}</p><p className="text-xs text-slate-500">User-entered capacity assumptions, not a guaranteed result.</p></section></main>;
}
