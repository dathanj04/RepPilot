import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {requireBusinessUser} from "@/lib/auth";
import {prisma} from "@/lib/db";
import {hubspotOAuthConfigured} from "@/lib/integrations/hubspot-oauth";
import {salesforceConfigured} from "@/lib/integrations/salesforce";
export const instant=false;
export const metadata={title:"CRM integration hub"};
export default async function IntegrationHub(){
 await connection();const user=await requireBusinessUser();if(user.roleKey!=="ORG_ADMIN")notFound();
 const [connections,matches]=await Promise.all([
 prisma.externalCRMConnection.findMany({where:{organizationId:user.organizationId},select:{id:true,provider:true,status:true,lastSyncAt:true,lastSyncStatus:true,credentialCiphertext:true}}),
 prisma.practiceCrmMatch.groupBy({by:["connectionId","status"],where:{organizationId:user.organizationId},_count:{_all:true}})
 ]);
 const providers=[{id:"salesforce",name:"Salesforce",configured:salesforceConfigured()},{id:"hubspot",name:"HubSpot",configured:hubspotOAuthConfigured()}];
 return <main className="mx-auto max-w-4xl space-y-4 p-4"><Link href="/admin" className="text-sm underline">Organization settings</Link><h1 className="text-2xl font-semibold">Enterprise CRM integration hub</h1><p className="text-sm text-slate-500">Review business practice imports and mapping health. A saved credential is not evidence of a successful live connection or verified referral synchronization.</p><div className="grid gap-3 sm:grid-cols-2">{providers.map(p=>{const c=connections.find(x=>x.provider===p.id);const counts=matches.filter(m=>m.connectionId===c?.id);return <section key={p.id} className="rounded-2xl border bg-white p-4"><h2 className="font-semibold">{p.name}</h2><p className="mt-2 text-sm">{c?.status==="connected"&&c.credentialCiphertext?"Credential saved":"Not connected"}</p><p className="text-xs text-slate-500">OAuth configuration: {p.configured?"Present":"Required"}{p.id==="hubspot"?" · Private token option available":""}</p><p className="mt-3 text-sm">Practice mappings</p>{counts.length?<ul className="text-sm">{counts.map(m=><li key={m.status}>{m.status}: {m._count._all}</li>)}</ul>:<p className="text-sm text-slate-500">No mappings recorded.</p>}<p className="mt-3 text-xs">Last recorded referral sync attempt: {c?.lastSyncAt?.toISOString()??"None"}</p><p className="text-xs">Recorded sync status: {c?.lastSyncStatus??"Unavailable"}</p><Link href={"/admin/"+p.id} className="mt-3 inline-flex rounded-xl bg-[#10263E] px-4 py-2 text-sm text-white">Manage connection and imports</Link></section>;})}</div><section className="rounded-xl border bg-white p-4"><h2 className="font-semibold">Additional CRM providers</h2><p className="text-sm">Microsoft Dynamics 365 and Zoho CRM: planned, not connected.</p></section><section className="rounded-xl border bg-white p-4"><h2 className="font-semibold">Account data exchange</h2><p className="text-sm">Use the existing account import tools for reviewed practice records. Do not import patient records.</p><Link href="/accounts#account-import" className="text-sm underline">Account import tools</Link></section><section className="rounded-xl border bg-white p-4"><h2 className="font-semibold">Referral synchronization</h2><p className="text-sm text-slate-500">Live referral synchronization is unavailable. Company imports and CRM opportunities do not establish referral counts.</p></section></main>;
}
