"use client";
import {useEffect,useState} from "react";
import {researchProspectAction} from "@/lib/maps/prospect-research-actions";
import type {PlaceCandidate} from "@/lib/maps/provider";
import {safeWebsiteUrl} from "@/lib/domain/urls";
type Research=Awaited<ReturnType<typeof researchProspectAction>>;
const cache=new Map<string,{time:number;result:Research}>();
const inflight=new Map<string,Promise<Research>>();
function research(place:PlaceCandidate,force=false){
 const input={name:place.name,street:place.street,city:place.city,state:place.state,zip:place.zip};
 const key=JSON.stringify(input),cached=cache.get(key);
 if(!force&&cached&&Date.now()-cached.time<300000)return Promise.resolve(cached.result);
 const active=inflight.get(key);if(active)return active;
 const task=researchProspectAction(input).then(result=>{if(result.candidates.length){if(cache.size>=100)cache.clear();cache.set(key,{time:Date.now(),result});}return result;}).finally(()=>inflight.delete(key));
 inflight.set(key,task);return task;
}
export function PracticePreview({place,autoLookup=false}:{place:PlaceCandidate;autoLookup?:boolean}){
 const p=place.preview,[result,setResult]=useState<Research|null>(null),[pending,setPending]=useState(false);
 const {name,street,city,state,zip}=place;
 useEffect(()=>{let alive=true;setResult(null);setPending(autoLookup);if(autoLookup)research(place).then(r=>{if(alive)setResult(r);}).catch(()=>{if(alive)setResult({candidates:[],message:"Registry lookup unavailable. Try again."});}).finally(()=>{if(alive)setPending(false);});return()=>{alive=false;};
 // Only selected practice identity changes trigger another lookup.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[name,street,city,state,zip,autoLookup]);
 async function lookup(){setPending(true);try{setResult(await research(place,true));}catch{setResult({candidates:[],message:"Registry lookup unavailable. Try again."});}finally{setPending(false);}}
 const address=[place.name,place.street,place.city,place.state,place.zip].join(", ");
 const view="https://www.google.com/maps/@?"+new URLSearchParams({api:"1",map_action:"pano",viewpoint:place.lat+","+place.lng});
 const directions="https://www.google.com/maps/dir/?"+new URLSearchParams({api:"1",destination:address});
 const phones=p?.phones??[],websites=(p?.websites??[]).flatMap(w=>{const u=safeWebsiteUrl(w);return u?[u]:[]});
 return <section className="mt-2 space-y-3 text-sm" aria-label="Practice details">
 <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"><h3 className="!m-0 font-semibold text-[#10263E]">Practice details</h3>
 <div><span className="text-xs font-medium text-slate-500">Phone</span>{phones.length?phones.map(phone=><a key={phone} className="block font-medium underline" href={"tel:"+phone.replace(/[^+0-9]/g,"")}>{phone}</a>):<div className="text-xs text-slate-500">Not listed by search provider</div>}</div>
 <div><span className="text-xs font-medium text-slate-500">Website</span>{websites.length?websites.map(url=><a key={url} className="block break-all underline" href={url} target="_blank" rel="noopener noreferrer">{url}</a>):<div className="text-xs text-slate-500">Not listed</div>}</div>
 {p?.categories.length?<div><span className="text-xs text-slate-500">Listed specialty / category</span><div>{p.categories.join(", ")}</div></div>:null}
 <details><summary className="cursor-pointer font-medium">Office hours</summary>{p?.hours.length?<ul className="text-xs">{p.hours.map(h=><li key={h.date}>{h.date}: {h.ranges.join(", ")}</li>)}</ul>:<div className="text-xs text-slate-500">Not available</div>}</details>
 <div className="grid grid-cols-2 gap-2"><a href={view} target="_blank" rel="noopener noreferrer" className="rounded-lg border bg-white p-2 text-center font-medium">Street View ↗</a><a href={directions} target="_blank" rel="noopener noreferrer" className="rounded-lg border bg-white p-2 text-center font-medium">Directions ↗</a></div>{p?<div className="text-[11px] text-slate-500">Business listing: {p.source}</div>:null}</div>
 <section className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3"><h3 className="!m-0 font-semibold text-emerald-950">NPI & registered specialties</h3><div className="text-xs text-slate-600">CMS NPPES · Organization NPI (Type 2)</div>
 {pending?<div role="status" className="text-xs">Searching the CMS registry…</div>:null}
 {result?<div className="space-y-2"><div role="status" className="text-xs text-slate-600">{result.message}</div>{result.candidates.map(c=><div key={c.npi} className="space-y-1 rounded-lg border border-emerald-200 bg-white p-2 text-xs"><div className="font-semibold">{c.name}</div><div className="font-bold text-base text-[#10263E]">NPI: {c.npi}</div><div>{c.match}</div><div>{c.address}</div><div>Phone: {c.phone||"Not listed"}</div><div>Fax: {c.fax||"Not listed"}</div><div>{c.taxonomies.join("; ")||"Taxonomy not listed"}</div><div>Registry updated: {c.updated||"Unknown"}</div><a href={"https://npiregistry.cms.hhs.gov/provider-view/"+c.npi} target="_blank" rel="noopener noreferrer" className="underline">View official NPI record ↗</a></div>)}</div>:null}
 {!pending&&(!result||!result.candidates.length)?<button type="button" onClick={()=>void lookup()} className="w-full rounded-lg border border-emerald-300 bg-white p-2 font-semibold">{result?"Retry NPI lookup":"Find NPI"}</button>:null}
 <a href="https://npiregistry.cms.hhs.gov/" target="_blank" rel="noopener noreferrer" className="block text-xs underline">Search official NPI registry ↗</a><div className="text-[11px] text-slate-600">Verify the identity before using a candidate record. A practice may bill under a different legal name. Registration does not establish licensure or affiliation.</div></section>
 </section>;
}
