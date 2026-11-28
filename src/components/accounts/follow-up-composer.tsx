"use client";
import {useState} from "react";
import {prepareFollowUpAction,createComposerTask} from "@/lib/follow-up-actions";
import {safeRecipient,type FollowUpKind} from "@/lib/domain/follow-up-draft";
type Draft={subject:string;body:string;to:string;kind:FollowUpKind;playbookTitle:string|null;suggestTask:string;guidance:string[]};
export function FollowUpComposer({accountId}:{accountId:string}){
 const [kind,setKind]=useState<FollowUpKind>("visit");
 const [draft,setDraft]=useState<Draft|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [title,setTitle]=useState("Follow up with practice");
 const [date,setDate]=useState("");
 const [approved,setApproved]=useState(false);
 async function generate(){
 setBusy(true);setNotice("");setApproved(false);
 try{const r=await prepareFollowUpAction(accountId,kind);if("error" in r){setNotice(r.error??"Unable to prepare draft.");return;}setDraft(r.draft);if(r.draft.kind!==kind)setNotice("No qualifying activity was found; an introduction draft was prepared instead.");}
 catch{setNotice("Unable to prepare draft.");}finally{setBusy(false);}
 }
 async function task(){
 setBusy(true);setNotice("");
 try{const r=await createComposerTask(accountId,title,date);setNotice("error" in r?r.error??"Unable to save task.":r.existing?"Matching open task already exists.":"Follow-up task saved.");}catch{setNotice("Unable to save task.");}finally{setBusy(false);}
 }
 const edit=(field:"to"|"subject"|"body",value:string)=>{setApproved(false);setDraft(d=>d?{...d,[field]:value}:null);};
 return <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 space-y-3">
 <h2 className="font-semibold">Intelligent follow-up</h2><p className="text-xs text-slate-500">Prepare and review outreach. Never include patient information.</p>
 <label className="grid gap-1 text-sm">Follow-up type<select className="rounded-xl border p-2" value={kind} onChange={e=>{setKind(e.target.value as FollowUpKind);setDraft(null);setApproved(false);}} disabled={busy}><option value="visit">After a visit</option><option value="lunch">After an educational lunch</option><option value="intro">Introduction</option><option value="commitment">Outstanding commitments</option></select></label>
 <button type="button" disabled={busy} onClick={()=>void generate()} className="rounded-xl bg-[#10263E] px-4 py-2 text-sm text-white">{busy?"Working…":"Prepare draft"}</button>
 {draft?<div className="grid gap-2">
 <label className="grid gap-1 text-sm">Recipient<input type="email" maxLength={254} value={draft.to} onChange={e=>edit("to",e.target.value)} className="rounded-xl border p-2"/></label>
 <label className="grid gap-1 text-sm">Subject<input maxLength={180} value={draft.subject} onChange={e=>edit("subject",e.target.value)} className="rounded-xl border p-2"/></label>
 <label className="grid gap-1 text-sm">Message<textarea rows={9} maxLength={4000} value={draft.body} onChange={e=>edit("body",e.target.value)} className="rounded-xl border p-2"/></label>
 {draft.playbookTitle?<div className="rounded-xl bg-slate-50 p-3 text-sm"><strong>Playbook: {draft.playbookTitle}</strong><ul className="list-disc pl-5">{draft.guidance.map((g,i)=><li key={i}>{g}</li>)}</ul></div>:null}
 <label className="flex gap-2 text-sm"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/>I reviewed the recipient and message.</label>
 {approved&&safeRecipient(draft.to)&&draft.subject.trim()&&draft.body.trim()?<a href={"mailto:"+safeRecipient(draft.to)+"?subject="+encodeURIComponent(draft.subject.replace(/[\r\n]/g," "))+"&body="+encodeURIComponent(draft.body)} className="underline text-sm">Open in email app</a>:null}
 <p className="text-xs text-slate-500">Opening email does not send it or confirm delivery.</p><p className="text-sm">{draft.suggestTask}</p>
 </div>:null}
 <form onSubmit={e=>{e.preventDefault();void task();}} className="grid gap-2 border-t pt-3"><h3 className="font-medium text-sm">Schedule follow-up task</h3><label className="grid gap-1 text-sm">Task title<input required maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} className="rounded-xl border p-2"/></label><label className="grid gap-1 text-sm">Due date<input type="date" required value={date} onChange={e=>setDate(e.target.value)} className="rounded-xl border p-2"/></label><button disabled={busy} className="rounded-xl border p-2 text-sm">Save follow-up task</button></form>
 <p role="status" className="text-sm">{notice}</p>
 </section>;
}
