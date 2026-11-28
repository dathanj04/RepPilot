import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {requireBusinessUser} from "@/lib/auth";
import {canViewTeam} from "@/lib/permissions";
import {loadExecutiveDashboard} from "@/lib/services/executive-dashboard";
import {copilotIntents,managementAnswer,type CopilotIntent} from "@/lib/domain/management-copilot";
export const instant=false;
export default async function CopilotPage({searchParams}:{searchParams:Promise<{question?:string;region?:string;period?:string}>}){
 await connection();
 const user=await requireBusinessUser();if(!canViewTeam(user.roleKey))notFound();
 const q=await searchParams;const r=await loadExecutiveDashboard(user.organizationId,q.period);
 const selected=r.regions.find(x=>x.name===q.region);
 const intent=copilotIntents.includes(q.question as CopilotIntent)?q.question as CopilotIntent:"coverage";
 const labels={coverage:"Which practices need attention?",activity:"How much outreach was recorded?",followups:"How are follow-ups performing?",goals:"How are configured goals performing?",referrals:"What referral data is available?"};
 const answer=managementAnswer(intent,selected??r.total,r.goals,selected?.name??"Organization");
 return <main className="mx-auto max-w-3xl space-y-4 p-4"><Link href="/manager" className="underline text-sm">Team dashboard</Link><h1 className="text-2xl font-semibold">Management Copilot</h1><p className="text-sm text-slate-500">Record-based answers to supported questions. No external AI calls or automatic changes.</p><form className="grid gap-3 rounded-xl border bg-white p-4"><label className="grid gap-1">Question<select name="question" defaultValue={intent} className="rounded-lg border p-2">{copilotIntents.map(i=><option key={i} value={i}>{labels[i]}</option>)}</select></label><label className="grid gap-1">Region<select name="region" defaultValue={selected?.name??""} className="rounded-lg border p-2"><option value="">Entire organization</option>{r.regions.map(x=><option key={x.name}>{x.name}</option>)}</select></label><label className="grid gap-1">Activity period<select name="period" defaultValue={r.period} className="rounded-lg border p-2">{["week","month","quarter"].map(p=><option key={p}>{p}</option>)}</select></label><button className="rounded-xl bg-[#10263E] p-3 text-white">Review answer</button></form><section className="rounded-xl border bg-white p-4"><h2 className="font-semibold">{labels[intent]}</h2><p className="mt-2">{answer}</p><p className="mt-2 text-xs text-slate-500">Source: recorded organization activity, current coverage and configured KPI goals. As of {r.now.toISOString()}.</p><Link href={"/manager/executive?period="+r.period} className="mt-3 inline-block text-sm underline">View source dashboard</Link></section></main>;
}
