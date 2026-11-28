import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {requireBusinessUser} from "@/lib/auth";
import {canViewTeam,canEditTeamRecords} from "@/lib/permissions";
import {prisma} from "@/lib/db";
import {parseOrgSettings} from "@/lib/org-settings";
import {regions,stateCodes} from "@/lib/domain/outreach-playbooks";
import {savePlaybookAction} from "@/lib/playbook-actions";
export const instant=false;
export const metadata={title:"Outreach playbooks"};
export default async function PlaybooksPage({searchParams}:{searchParams:Promise<{id?:string;notice?:string}>}){
 await connection();
 const user=await requireBusinessUser();
 if(!canViewTeam(user.roleKey))notFound();
 const {id,notice}=await searchParams;
 const [org,territories]=await Promise.all([prisma.organization.findUniqueOrThrow({where:{id:user.organizationId},select:{settings:true}}),prisma.territory.findMany({where:{organizationId:user.organizationId},select:{id:true,name:true},orderBy:{name:"asc"}})]);
 const list=parseOrgSettings(org.settings).outreachPlaybooks;
 const selected=list.find(p=>p.id===id);
 const editable=canEditTeamRecords(user.roleKey);
 return <div className="mx-auto max-w-4xl space-y-4 px-4 py-5">
  <Link href="/manager" className="text-sm underline">Team dashboard</Link>
  <h1 className="text-2xl font-semibold">Outreach playbooks</h1>
  <p className="text-sm text-slate-600">Create evergreen national, regional, state and territory strategies. Published playbooks appear for matching practices. They never override account visit cadence.</p>
  {notice?<p role="status" className="rounded-xl bg-white p-3 text-sm">{notice}</p>:null}
  <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
   <div className="flex items-center justify-between"><h2 className="font-semibold">Library ({list.length}/50)</h2>{editable?<Link href="/manager/playbooks" className="text-sm underline">New playbook</Link>:null}</div>
   {!list.length?<p className="mt-2 text-sm text-slate-500">No playbooks yet.</p>:null}
   <ul className="mt-3 space-y-2">{list.slice().sort((a,b)=>a.title.localeCompare(b.title)).map(p=><li key={p.id}><Link href={"/manager/playbooks?id="+p.id} className="block rounded-xl border p-3"><p className="font-medium">{p.title}</p><p className="text-xs text-slate-500">{p.status} · {[p.region,p.state,territories.find(t=>t.id===p.territoryId)?.name||(p.territoryId?"Unavailable territory":"")].filter(Boolean).join(" · ")||"National"} · {p.specialty||"All specialties"} · {p.cadenceDays} days</p></Link></li>)}</ul>
  </section>
  {editable?<form key={selected?.id??"new"} action={savePlaybookAction} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
   <h2 className="font-semibold">{selected?"Edit playbook":"Create playbook"}</h2>
   <input type="hidden" name="id" value={selected?.id??""}/>
   <label className="grid gap-1 text-sm">Title<input name="title" required maxLength={120} defaultValue={selected?.title??""} className="h-11 rounded-xl border px-3"/></label>
   <label className="grid gap-1 text-sm">Specialty (blank for all; exact match to account specialty)<input name="specialty" maxLength={100} defaultValue={selected?.specialty??""} className="h-11 rounded-xl border px-3"/></label>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="grid gap-1 text-sm">US region<select name="region" defaultValue={selected?.region??""} className="h-11 rounded-xl border px-3"><option value="">All regions</option>{Object.keys(regions).map(r=><option key={r}>{r}</option>)}</select></label>
    <label className="grid gap-1 text-sm">State<select name="state" defaultValue={selected?.state??""} className="h-11 rounded-xl border px-3"><option value="">All states</option>{stateCodes.slice().sort().map(s=><option key={s}>{s}</option>)}</select></label>
    <label className="grid gap-1 text-sm">Custom territory<select name="territoryId" defaultValue={selected?.territoryId??""} className="h-11 rounded-xl border px-3"><option value="">All territories</option>{selected?.territoryId&&!territories.some(t=>t.id===selected.territoryId)?<option value={selected.territoryId}>Unavailable territory — choose another</option>:null}{territories.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    <label className="grid gap-1 text-sm">Recommended visit interval (days)<input name="cadenceDays" type="number" min={1} max={365} required defaultValue={selected?.cadenceDays??30} className="h-11 rounded-xl border px-3"/></label>
   </div>
   <p className="text-xs text-slate-500">All chosen geographic filters must match. Leave every filter blank for national coverage. Verify local payer information before publishing.</p>
   <label className="grid gap-1 text-sm">Objective<textarea name="objective" required maxLength={500} defaultValue={selected?.objective??""} className="min-h-24 rounded-xl border p-3"/></label>
   {(["talkingPoints","resources","followUps"] as const).map(k=><label key={k} className="grid gap-1 text-sm">{({talkingPoints:"Talking points",resources:"Educational resources",followUps:"Suggested follow-ups"})[k]} (one per line, up to 10)<textarea name={k} defaultValue={selected?.[k].join("\n")??""} className="min-h-24 rounded-xl border p-3"/></label>)}
   <p className="text-xs text-slate-500">Do not include patient information. Suggested activities are guidance only.</p>
   <div className="flex flex-wrap gap-2">{(["DRAFT","PUBLISHED","ARCHIVED"] as const).map((status,i)=><button key={status} type="submit" name="status" value={status} className={"h-11 rounded-xl px-4 text-sm "+(i===1?"bg-[#19B78A] text-[#06281f]":"border")}>{["Save draft","Publish","Archive"][i]}</button>)}</div>
  </form>:selected?<section className="rounded-xl bg-white p-4"><h2 className="font-semibold">{selected.title}</h2><p>{selected.objective}</p>{(["talkingPoints","resources","followUps"] as const).map(k=><ul key={k} className="mt-3 list-disc pl-5">{selected[k].map((v,i)=><li key={i}>{v}</li>)}</ul>)}</section>:null}
 </div>;
}
