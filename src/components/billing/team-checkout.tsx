"use client";
import {useState} from "react";
import {startCheckoutAction} from "@/lib/billing-actions";
export function TeamCheckout({enabled,trial,trialEnd,currentSeats}:{enabled:boolean;trial:boolean;trialEnd:string|null;currentSeats:number|null}){
 const [annual,setAnnual]=useState(true),[seats,setSeats]=useState(2),[consent,setConsent]=useState(false);
 const total=seats*(annual?384:38.4),money=(n:number)=>n.toLocaleString("en-US",{style:"currency",currency:"USD"});
 return <section className="rounded-2xl border border-emerald-500 bg-white p-5 space-y-4"><h2 className="text-xl font-semibold">Team</h2><p className="text-sm text-slate-600">One company workspace, Business features for every user, centralized billing and manager oversight.</p>
 {currentSeats!==null?<p className="font-medium">Current subscription: {currentSeats} seats. Contact support to change seat quantity.</p>:null}
 <div className="grid grid-cols-2 gap-2">{[false,true].map(a=><button type="button" key={String(a)} aria-pressed={annual===a} onClick={()=>{setAnnual(a);setConsent(false)}} className={"rounded-xl border p-3 text-left "+(annual===a?"border-emerald-600 bg-emerald-50":"")}><strong>{a?"Annual":"Monthly"}</strong><p>{a?"$32":"$38.40"} / seat / month</p><p className="text-xs text-emerald-800">Save {a?"33.33%":"20%"}</p></button>)}</div>
 <form action={startCheckoutAction} className="space-y-3"><input type="hidden" name="plan" value={annual?"team_annual":"team_monthly"}/><label className="block text-sm">Number of seats (including administrators and managers)<input name="seats" type="number" min={2} max={100} required value={seats} onChange={e=>{setSeats(Number(e.target.value));setConsent(false)}} className="mt-1 min-h-11 w-full rounded-xl border px-3"/></label>
 <p className="text-2xl font-semibold">{money(total)} / {annual?"year":"month"}</p><p className="text-sm text-emerald-800">Annual savings: {money(seats*(annual?192:115.2))} versus Business monthly billing. Plus applicable tax.</p>
 <label className="flex gap-2 text-xs"><input type="checkbox" name="billingConsent" value="yes" required checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={!enabled}/><span>I authorize {money(total)} per {annual?"year":"month"} for {seats} seats plus applicable tax, {trial?"starting after my trial ends on "+trialEnd:"starting at subscription"}. Renews until canceled.</span></label>
 <button disabled={!enabled||!consent||!Number.isInteger(seats)||seats<2||seats>100} className="min-h-12 w-full rounded-xl bg-[#087f5b] text-sm font-semibold text-white disabled:opacity-40">{trial?"Add card · pay after trial":"Subscribe to Team"}</button></form>
 {!enabled?<p className="text-xs text-slate-500">Only the organization administrator can start a new Team subscription. Existing subscribers: contact support for changes.</p>:null}</section>
}
