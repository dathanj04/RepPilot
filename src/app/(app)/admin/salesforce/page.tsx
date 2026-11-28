import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireBusinessUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { salesforceConfigured } from "@/lib/integrations/salesforce";
import { salesforceCompanyPage } from "@/lib/integrations/salesforce-credentials";
import { disconnectSalesforceAction } from "@/lib/integrations/salesforce-actions";
import { consumeSharedRateLimit } from "@/lib/domain/rate-limit-store";
export const instant=false;
export const metadata={title:"Salesforce integration"};
export default async function SalesforcePage({searchParams}:{searchParams:Promise<{cursor?:string;notice?:string}>}){
 await connection();
 const user=await requireBusinessUser();
 if(user.roleKey!=="ORG_ADMIN")notFound();
 const {cursor,notice}=await searchParams;
 const crm=await prisma.externalCRMConnection.findUnique({where:{organizationId_provider:{organizationId:user.organizationId,provider:"salesforce"}}});
 const connected=crm?.status==="connected"&&!!crm.credentialCiphertext;
 let page:Awaited<ReturnType<typeof salesforceCompanyPage>>|null=null,error="";
 if(connected){
  const limit=await consumeSharedRateLimit(prisma,"salesforce-read:"+user.id,30,600000);
  if(!limit.ok)error="Account browsing temporarily paused.";
  else try{page=await salesforceCompanyPage(user.organizationId,cursor);}catch{error="Salesforce account data unavailable. Check your connection.";}
 }
 return <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
  <Link href="/admin" className="text-sm underline">Organization settings</Link>
  <h1 className="text-2xl font-semibold">Salesforce integration</h1>
  <p className="text-sm text-slate-600">Browse organization Account records. No automatic imports, patient records or CRM writes. Use a dedicated read-only Salesforce integration user.</p>
  {notice?<p role="status">{notice}</p>:null}
  <section className="rounded-xl border bg-white p-4"><h2 className="font-semibold">{connected?"Credential saved":"Not connected"}</h2>
  {salesforceConfigured()?<a href="/api/crm/salesforce/start" className="mt-3 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-white">{connected?"Reconnect Salesforce":"Authorize Salesforce"}</a>:<p className="text-sm text-slate-500">Platform administrator must configure the Salesforce app.</p>}
  {connected?<form action={disconnectSalesforceAction} className="mt-3"><button className="rounded-xl border px-4 py-2 text-sm">Disconnect</button></form>:null}</section>
  {error?<p role="alert">{error}</p>:null}
  {page?<section className="rounded-xl border bg-white p-4"><h2 className="font-semibold">Salesforce accounts</h2><ul className="mt-3 space-y-3">{page.accounts.map(a=><li key={a.id} className="border-b pb-2 text-sm"><p className="font-medium">{a.name}</p><p>{[a.city,a.state,a.website].filter(Boolean).join(" · ")}</p><p className="text-xs">Account ID: {a.id}</p></li>)}</ul>{!page.accounts.length?<p>No accounts on this page.</p>:null}<div className="mt-3 flex gap-4"><Link href="/admin" className="underline text-sm">Review mappings</Link>{page.next?<Link href={"/admin/salesforce?cursor="+encodeURIComponent(page.next)} className="underline text-sm">Next page</Link>:null}</div></section>:null}
 </div>;
}
