import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {requireBusinessUser} from "@/lib/auth";
import {canViewTeam} from "@/lib/permissions";
import {prisma} from "@/lib/db";
import {parseOrgSettings} from "@/lib/org-settings";
import {marketIntelligence} from "@/lib/domain/market-intelligence";
import {regions} from "@/lib/domain/outreach-playbooks";
export const instant=false;
export default async function MarketsPage({searchParams}:{searchParams:Promise<{region?:string}>}){
 await connection();const user=await requireBusinessUser();if(!canViewTeam(user.roleKey))notFound();
 const {region}=await searchParams;
 const [org,accounts]=await Promise.all([prisma.organization.findUniqueOrThrow({where:{id:user.organizationId},select:{settings:true}}),prisma.account.findMany({where:{organizationId:user.organizationId,status:"ACTIVE"},select:{id:true,state:true,specialty:true,providerCount:true,lastVisitAt:true,visitFrequencyDays:true,assignments:{where:{organizationId:user.organizationId},select:{userId:true}}}})]);
 const rows=marketIntelligence(accounts,new Date(),parseOrgSettings(org.settings).staleBriefingDays).filter(r=>!region||r.region===region);
 return <main className="mx-auto max-w-5xl space-y-4 px-4 py-5"><Link href="/manager" className="text-sm underline">Team dashboard</Link><h1 className="text-2xl font-semibold">Market intelligence</h1><p className="text-sm text-slate-500">Internal account footprint only. Recorded provider counts are not verified unique providers or market density. Missing states do not indicate an untapped or underserved market.</p><div className="flex flex-wrap gap-2">{["",...Object.keys(regions),"Unknown"].map(r=><Link key={r} href={"/manager/markets"+(r?"?region="+r:"")} className="rounded-full border px-3 py-2 text-sm">{r||"All regions"}</Link>)}</div><div className="grid gap-3 sm:grid-cols-2">{rows.map(r=><section key={r.state} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200"><h2 className="font-semibold">{r.state} · {r.region}</h2><p className="text-sm">{r.practices} active practices · {r.recordedProviders} recorded provider positions</p><p className="mt-2 text-sm">Coverage: {r.coverage.toFixed(1)}% · Unassigned: {r.unassigned} · Never visited: {r.neverVisited}</p><ul className="mt-2 text-xs text-slate-500">{r.specialties.map(([name,n])=><li key={name}>{name}: {n}</li>)}</ul></section>)}</div>{!rows.length?<p>No active accounts recorded in this view.</p>:null}</main>;
}
