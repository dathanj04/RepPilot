import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireBusinessUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hubspotAccessToken } from "@/lib/integrations/hubspot-credentials";
import { hubspotOAuthConfigured } from "@/lib/integrations/hubspot-oauth";
import { readHubSpotCompanies } from "@/lib/integrations/hubspot";
import { connectHubSpotAction, disconnectHubSpotAction } from "@/lib/integrations/hubspot-actions";
import { consumeSharedRateLimit } from "@/lib/domain/rate-limit-store";
export const instant=false;
export const metadata={title:"HubSpot integration"};
export default async function HubSpotPage({searchParams}:{searchParams:Promise<{after?:string}>}){
 await connection();
 const user=await requireBusinessUser();
 if(user.roleKey!=="ORG_ADMIN")notFound();
 const {after}=await searchParams;
 const crm=await prisma.externalCRMConnection.findUnique({where:{organizationId_provider:{organizationId:user.organizationId,provider:"hubspot"}}});
 const connected=crm?.status==="connected"&&!!crm.credentialCiphertext;
 let page:Awaited<ReturnType<typeof readHubSpotCompanies>>|null=null;
 let error="";
 if(connected&&crm?.credentialCiphertext){
  const rate=await consumeSharedRateLimit(prisma,"hubspot-read:"+user.id,30,600000);
  if(!rate.ok)error="Company browsing is temporarily paused.";
  else try{page=await readHubSpotCompanies(await hubspotAccessToken(user.organizationId),after);}catch{error="HubSpot company data is unavailable. Check the connection or try again later.";}
 }
 return <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
  <Link href="/admin" className="text-sm underline">Organization settings</Link>
  <h1 className="text-2xl font-semibold">HubSpot company integration</h1>
  <p className="text-sm text-slate-600">Read-only company records for practice mapping. No patient data, contacts, referral counts, or automatic CRM writes.</p>
  <section className="rounded-xl border bg-white p-4">
   <h2 className="font-semibold">{connected?"Credential saved":"Not connected"}</h2>
   {hubspotOAuthConfigured()?<a href="/api/crm/hubspot/start" className="mt-3 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-white">Authorize with HubSpot</a>:<p className="mt-2 text-xs text-slate-500">OAuth requires the platform administrator to configure the HubSpot app.</p>}
   <form action={connectHubSpotAction} className="mt-3 grid gap-2">
    <label className="text-sm">Private app access token<input name="token" type="password" autoComplete="off" required maxLength={512} className="mt-1 h-11 w-full rounded-xl border px-3"/></label>
    <p className="text-xs text-slate-500">Use a dedicated HubSpot token with crm.objects.companies.read only. Reconnecting marks existing mappings for review.</p>
    <button className="h-11 rounded-xl bg-[#10263E] text-white">{connected?"Replace connection":"Verify and connect"}</button>
   </form>
   {connected?<form action={disconnectHubSpotAction} className="mt-3"><button className="rounded-xl border px-4 py-2 text-sm">Disconnect</button></form>:null}
  </section>
  {error?<p role="alert" className="text-sm">{error}</p>:null}
  {page?<section className="rounded-xl border bg-white p-4">
   <h2 className="font-semibold">HubSpot companies</h2>
   <p className="mt-1 text-xs text-slate-500">Review company IDs and use Organization settings to approve a mapping. No accounts are changed automatically.</p>
   <ul className="mt-3 space-y-3">{page.companies.map(c=><li key={c.id} className="border-b pb-2 text-sm"><p className="font-medium">{c.name||"Unnamed company"}</p><p className="text-xs text-slate-500">{[c.city,c.state,c.domain].filter(Boolean).join(" · ")}</p><p className="text-xs">Company ID: {c.id}</p></li>)}</ul>
   {!page.companies.length?<p className="text-sm text-slate-500">No companies on this page.</p>:null}
   <div className="mt-3 flex gap-4 text-sm"><Link href="/admin" className="underline">Review mappings</Link>{page.next?<Link className="underline" href={"/admin/hubspot?after="+encodeURIComponent(page.next)}>Next page</Link>:null}</div>
  </section>:null}
 </div>;
}
