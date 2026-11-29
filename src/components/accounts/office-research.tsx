"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {researchSavedOfficeAction} from "@/lib/maps/office-enrichment-actions";
export function OfficeResearch({id,name,address}:{id:string;name:string;address:string}){
 const router=useRouter();
 const [busy,setBusy]=useState(false);
 const [result,setResult]=useState<Awaited<ReturnType<typeof researchSavedOfficeAction>>|null>(null);
 const [error,setError]=useState("");
 const query="https://www.google.com/search?q="+encodeURIComponent(name+" "+address+" official website contact");
 return <section className="mt-3 rounded-xl border border-emerald-200 bg-white p-3 text-sm">
 <button type="button" disabled={busy} className="min-h-11 w-full rounded-xl bg-[#10263E] px-3 font-semibold text-white disabled:opacity-50" onClick={async()=>{setBusy(true);setError("");try{const r=await researchSavedOfficeAction(id);setResult(r);if(r.phone)router.refresh();}catch{setError("Research unavailable. Please try again.");}finally{setBusy(false);}}}>{busy?"Researching office…":"Research office"}</button>
 {error?<p role="alert" className="mt-2 text-red-700">{error}</p>:null}
 {result?<div className="mt-2 space-y-2"><p role="status">{result.message}</p>{result.phones.map(v=><p key={v}>Listing phone: {v}</p>)}{result.websites.map(v=><a key={v} href={v} target="_blank" rel="noopener noreferrer" className="block break-all underline">Listing website: {v}</a>)}<p className="text-xs text-slate-500">Registry and listing details may be outdated. Verify against the office website before use.</p><a href={query} target="_blank" rel="noopener noreferrer" className="block underline">Find official website and email</a><Link href={"/accounts/"+id+"/edit"} className="block font-semibold underline">Review and save office details</Link></div>:null}
 </section>;
}
