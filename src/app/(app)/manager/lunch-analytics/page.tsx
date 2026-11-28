import Link from "next/link";
import {notFound} from "next/navigation";
import {connection} from "next/server";
import {requireBusinessUser} from "@/lib/auth";
import {canViewTeam} from "@/lib/permissions";
import {loadLunchAnalytics} from "@/lib/services/lunch-analytics";
import {formatCents} from "@/lib/domain/spending";
export const instant=false;
export const metadata={title:"Lunch & Learn analytics"};
export default async function LunchAnalyticsPage({searchParams}:{searchParams:Promise<{period?:string}>}){
 await connection();
 const user=await requireBusinessUser();
 if(!canViewTeam(user.roleKey))notFound();
 const {period}=await searchParams;
 const report=await loadLunchAnalytics(user.organizationId,period);
 const m=report.summary;
 const date=(d:Date)=>d.toISOString().slice(0,10);
 return <div className="mx-auto max-w-5xl space-y-4 px-4 py-5">
 <Link href="/manager" className="text-sm underline">Team dashboard</Link>
 <h1 className="text-2xl font-semibold">Lunch & Learn analytics</h1>
 <div className="flex flex-wrap gap-2">{(["month","quarter","year"] as const).map(p=><Link key={p} href={"/manager/lunch-analytics?period="+p} aria-current={report.period===p?"page":undefined} className={"rounded-full px-4 py-2 text-sm "+(report.period===p?"bg-[#10263E] text-white":"bg-white ring-1 ring-slate-200")}>This {p}</Link>)}</div>
 <p className="text-xs text-slate-500">Booking start dates: {date(report.start)} through {date(new Date(+report.end-1))} UTC. Outcomes and follow-up status reflect current records. Spending includes recorded ledger entries linked to these bookings through now, not commitments.</p>
 <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[
 ["Completed events",m.completed],["Upcoming confirmed or scheduled",m.upcoming],["Canceled bookings",m.canceled],["Other booking statuses",m.other],["Unique practices with completed events",m.uniquePractices],["Recorded spending",formatCents(m.totalRecordedCents)],["Average recorded cost per completed event",m.averageRecordedCostCents===null?"Not recorded":formatCents(m.averageRecordedCostCents)],["Confirmed headcount (not attendance)",m.confirmedHeadcountEvents?m.confirmedHeadcount:"Not recorded"],["Overdue linked follow-ups",m.overdueFollowUps]
 ].map(([label,value])=><div key={label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200"><p className="text-xl font-semibold">{value}</p><p className="text-xs text-slate-500">{label}</p></div>)}</div>
 <p className="text-xs text-slate-500">Cost recorded for {m.completedWithCost} of {m.completed} completed events. Confirmed headcount recorded for {m.confirmedHeadcountEvents} completed events. {m.openFollowUps} open and {m.completedFollowUps} completed linked follow-ups. No claim of actual attendance or referral causation is made.</p>
 <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200"><h2 className="font-semibold">Activity by representative</h2>
 {!report.representatives.length?<p className="mt-2 text-sm text-slate-500">No bookings in this period.</p>:<div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Representative","Completed","Upcoming","Canceled","Recorded spend","Overdue tasks"].map(h=><th key={h} scope="col" className="p-2">{h}</th>)}</tr></thead><tbody>{report.representatives.map(r=><tr key={r.id} className="border-t"><td className="p-2">{r.name}</td><td className="p-2">{r.completed}</td><td className="p-2">{r.upcoming}</td><td className="p-2">{r.canceled}</td><td className="p-2">{formatCents(r.totalRecordedCents)}</td><td className="p-2">{r.overdueFollowUps}</td></tr>)}</tbody></table></div>}</section>
 <a href={"/api/reports/lunch-analytics?period="+report.period} className="inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm text-white">Export Excel-compatible CSV</a>
 </div>;
}
