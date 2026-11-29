"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {researchSavedOfficeAction} from "@/lib/maps/office-enrichment-actions";
import {safeWebsiteUrl} from "@/lib/domain/urls";

function dial(value:string|null|undefined){
 const number=value?.trim().replace(/[().\s-]/g,"")??"";
 return /^\+?\d{10,15}$/.test(number)?number:null;
}
const style="flex min-h-11 min-w-0 items-center justify-center rounded-xl px-2 text-center text-sm font-medium ring-1 ring-slate-200";
export function OfficeResearch({id,name,address,phone,email,website,canResearch,canEdit}:{id:string;name:string;address:string;phone:string|null;email:string|null;website:string|null;canResearch:boolean;canEdit:boolean}){
 const router=useRouter();
 const [busy,setBusy]=useState(false);
 const [result,setResult]=useState<Awaited<ReturnType<typeof researchSavedOfficeAction>>|null>(null);
 const [error,setError]=useState("");
 const [requested,setRequested]=useState<"phone"|"website"|null>(null);
 const query="https://www.google.com/search?q="+encodeURIComponent(name+" "+address+" official website contact");
 const savedPhone=dial(phone)||dial(result?.phone);
 const savedWebsite=safeWebsiteUrl(website);
 const phones=[...new Set((result?.phones??[]).flatMap(v=>{const n=dial(v);return n?[n]:[];}))];
 const websites=[...new Set((result?.websites??[]).flatMap(v=>{const u=safeWebsiteUrl(v);return u?[u]:[];}))];
 const foundPhone=savedPhone||(!phone&&phones.length===1?phones[0]:null);
 const foundWebsite=savedWebsite||(!website&&websites.length===1?websites[0]:null);
 async function research(field:"phone"|"website"|null){
  setRequested(field);setBusy(true);setError("");
  try{const r=await researchSavedOfficeAction(id);setResult(r);if(r.phone)router.refresh();}
  catch{setError("Research unavailable. Please try again or search the official office listing.");}
  finally{setBusy(false);}
 }
 return <section aria-label="Office contact actions">
 <div className="grid grid-cols-3 gap-2">
 {foundPhone?<a href={"tel:"+foundPhone} className={style+" bg-white text-[#10263E]"} title={savedPhone?"Call office":"Call listed office number"}>Call</a>:canResearch?<button type="button" disabled={busy} onClick={()=>void research("phone")} className={style+" bg-white text-[#087f5b] disabled:opacity-60"}>{busy&&requested==="phone"?"Finding…":"Find phone"}</button>:<span aria-disabled="true" className={style+" bg-slate-100 text-slate-500"}>Call</span>}
 {email?<a href={"mailto:"+email} className={style+" bg-white text-[#10263E]"}>Email</a>:<span aria-disabled="true" className={style+" bg-slate-100 text-slate-500"}>Email</span>}
 {foundWebsite?<a href={foundWebsite} target="_blank" rel="noopener noreferrer" className={style+" bg-white text-[#10263E]"}>Website</a>:canResearch?<button type="button" disabled={busy} onClick={()=>void research("website")} className={style+" bg-white text-[#087f5b] disabled:opacity-60"}>{busy&&requested==="website"?"Finding…":"Find website"}</button>:<span aria-disabled="true" className={style+" bg-slate-100 text-slate-500"}>Website</span>}
 </div>
 {(!savedPhone||!email||!savedWebsite)?<div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600"><span>Not on file: {[!savedPhone&&"phone",!email&&"email",!savedWebsite&&"website"].filter(Boolean).join(", ")}.</span>{canEdit?<Link href={"/accounts/"+id+"/edit"} className="inline-flex min-h-9 items-center font-semibold text-[#087f5b] underline">Add office details</Link>:<span>Ask your manager to update this office.</span>}</div>:null}
 {canResearch&&(!savedPhone||!email||!savedWebsite)?<button type="button" disabled={busy} onClick={()=>void research(null)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-[#10263E] disabled:opacity-60">{busy?"Researching office…":"Research office"}</button>:null}
 {error?<p role="alert" className="mt-2 text-sm text-red-700">{error}</p>:null}
 {result?<div className="mt-2 space-y-2 rounded-xl border bg-white p-3 text-sm"><p role="status">{result.message}</p>{savedPhone?<a href={"tel:"+savedPhone} className="block font-semibold text-[#087f5b] underline">Call {savedPhone}</a>:null}{phones.filter(v=>v!==savedPhone).map(v=><a key={v} href={"tel:"+v} className="block underline">Call listed number: {v}</a>)}{websites.map(v=><a key={v} href={v} target="_blank" rel="noopener noreferrer" className="block break-all underline">Open listed website: {v}</a>)}<p className="text-xs text-slate-500">Listing details are for this lookup only and may be outdated. Confirm the office identity before calling or visiting a website.</p>{!foundPhone||!foundWebsite||!email?<a href={query} target="_blank" rel="noopener noreferrer" className="block underline">Search official office contact information</a>:null}</div>:null}
 </section>;
}
