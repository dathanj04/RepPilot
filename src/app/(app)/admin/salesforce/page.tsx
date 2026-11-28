import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireBusinessUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { salesforceConfigured } from "@/lib/integrations/salesforce";
import { importSalesforceCompanyAction } from "@/lib/integrations/salesforce-import-actions";
import { possiblePracticeDuplicates } from "@/lib/domain/crm-import";
import { salesforcePractice, salesforceCompanyPage } from "@/lib/integrations/salesforce-credentials";
import { disconnectSalesforceAction } from "@/lib/integrations/salesforce-actions";
import { consumeSharedRateLimit } from "@/lib/domain/rate-limit-store";
export const instant=false;
export const metadata={title:"Salesforce integration"};
export default async function SalesforcePage({searchParams}:{searchParams:Promise<{cursor?:string;notice?:string;review?:string}>}){
 await connection();
 const user=await requireBusinessUser();
 if(user.roleKey!=="ORG_ADMIN")notFound();
 const {cursor,notice,review}=await searchParams;
 const crm=await prisma.externalCRMConnection.findUnique({where:{organizationId_provider:{organizationId:user.organizationId,provider:"salesforce"}}});
 const connected=crm?.status==="connected"&&!!crm.credentialCiphertext;
 let page:Awaited<ReturnType<typeof salesforceCompanyPage>>|null=null,error="";
 let company:Awaited<ReturnType<typeof salesforcePractice>>["company"]|null=null;
 let blocked="";
 if(connected){
  const limit=await consumeSharedRateLimit(prisma,"salesforce-read:"+user.id,30,600000);
  if(!limit.ok)error="Account browsing temporarily paused.";
  else try{
   page=await salesforceCompanyPage(user.organizationId,cursor);
   if(review){
    const verified=await salesforcePractice(user.organizationId,review);
    company=verified.company;
    const [mapping,accounts]=await Promise.all([
     prisma.practiceCrmMatch.findUnique({where:{connectionId_externalOrganizationId:{connectionId:verified.connectionId,externalOrganizationId:company.id}}}),
     prisma.account.findMany({where:{organizationId:user.organizationId},select:{id:true,name:true,street:true,city:true,state:true,zip:true}})
    ]);
    if(mapping?.accountId||mapping?.status==="rejected")blocked="Already mapped or rejected.";
    else if([company.name,company.street,company.city,company.state,company.zip].some(v=>!v.trim()||v.trim().length>250))blocked="Complete business name and address required.";
    else if(possiblePracticeDuplicates(company,accounts).length)blocked="Potential duplicate. Review existing practice mappings before importing.";
   }
  }catch{company=null;error="Salesforce account data unavailable or business status could not be verified. Check your connection.";}
 }
 return <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
  <Link href="/admin" className="text-sm underline">Organization settings</Link>
  <h1 className="text-2xl font-semibold">Salesforce integration</h1>
  <p className="text-sm text-slate-600">Browse organization Account records. No automatic imports, patient records or CRM writes. Use a dedicated read-only Salesforce integration user.</p>
  {notice?<p role="status">{notice}</p>:null}
  <section className="rounded-xl border bg-white p-4"><h2 className="font-semibold">{connected?"Credential saved":"Not connected"}</h2>
  {salesforceConfigured()?<a href="/api/crm/salesforce/start" className="mt-3 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-white">{connected?"Reconnect Salesforce":"Authorize Salesforce"}</a>:<p className="text-sm text-slate-500">Platform administrator must configure the Salesforce app.</p>}
  {connected?<form action={disconnectSalesforceAction} className="mt-3"><button className="rounded-xl border px-4 py-2 text-sm">Disconnect</button></form>:null}</section>
  {company?<section className="rounded-xl border bg-white p-4"><h2 className="font-semibold">Review business account</h2><p className="mt-2 text-sm">{company.name} · {[company.street,company.city,company.state,company.zip].join(", ")}</p>{blocked?<p role="status" className="mt-2 text-sm">{blocked}</p>:<form action={importSalesforceCompanyAction} className="mt-3 grid gap-2"><input type="hidden" name="companyId" value={company.id}/>{(["name","street","city","state","zip"] as const).map(k=><input key={k} type="hidden" name={k} value={company[k].trim()}/>)}<label className="text-sm">Practice specialty<input name="specialty" required maxLength={250} className="mt-1 h-11 w-full rounded-xl border px-3"/></label><label className="text-sm"><input type="checkbox" name="approve" required/> I approve creating this new practice account.</label><p className="text-xs text-slate-500">The new practice remains unassigned and requires verified map coordinates.</p><button className="h-11 rounded-xl bg-[#10263E] text-white">Import reviewed practice</button></form>}</section>:null}
  {error?<p role="alert">{error}</p>:null}
  {page?<section className="rounded-xl border bg-white p-4"><h2 className="font-semibold">Salesforce accounts</h2><ul className="mt-3 space-y-3">{page.accounts.map(a=><li key={a.id} className="border-b pb-2 text-sm"><p className="font-medium">{a.name}</p><p>{[a.city,a.state,a.website].filter(Boolean).join(" · ")}</p><p className="text-xs">Account ID: {a.id}</p><Link className="mt-1 inline-block underline" href={"/admin/salesforce?review="+encodeURIComponent(a.id)+(cursor?"&cursor="+encodeURIComponent(cursor):"")}>Review import</Link></li>)}</ul>{!page.accounts.length?<p>No accounts on this page.</p>:null}<div className="mt-3 flex gap-4"><Link href="/admin" className="underline text-sm">Review mappings</Link>{page.next?<Link href={"/admin/salesforce?cursor="+encodeURIComponent(page.next)} className="underline text-sm">Next page</Link>:null}</div></section>:null}
 </div>;
}
