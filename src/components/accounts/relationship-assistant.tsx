"use client";
import {useState} from "react";
import {askRelationshipAssistant} from "@/lib/relationship-assistant-actions";
const prompts=["What should I do next?","What did we discuss during our last visit?","Which follow-ups are outstanding?","Show recent engagement activity","Are verified referral counts available?"];
type Entry={question:string;answer:string;source?:string};
export function RelationshipAssistant({accountId}:{accountId:string}){
 const [question,setQuestion]=useState("");
 const [entries,setEntries]=useState<Entry[]>([]);
 const [pending,setPending]=useState(false);
 async function ask(value:string){
  const q=value.trim();
  if(!q||pending)return;
  setPending(true);setQuestion("");
  try{
   const result=await askRelationshipAssistant(accountId,q);
   const entry="error" in result?{question:q,answer:result.error??"No answer available."}:{question:q,answer:result.text,source:result.source};
   setEntries(old=>[...old,entry].slice(-10));
  }catch{setEntries(old=>[...old,{question:q,answer:"Unable to load account information. Try again."}].slice(-10));}
  finally{setPending(false);}
 }
 return <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
  <h2 className="font-semibold text-[#10263E]">Relationship assistant</h2>
  <p className="mt-1 text-xs text-slate-500">Ask about recorded outreach for this account. Do not enter patient information. This assistant does not send messages or change records.</p>
  <div className="mt-3 flex flex-wrap gap-2">{prompts.map(q=><button key={q} type="button" disabled={pending} onClick={()=>void ask(q)} className="rounded-xl border px-3 py-2 text-xs">{q}</button>)}</div>
  <div aria-live="polite" className="mt-4 space-y-3">{entries.map((e,i)=><div key={i} className="space-y-2"><p className="ml-8 rounded-xl bg-[#10263E] p-3 text-sm text-white">{e.question}</p><div className="mr-8 rounded-xl bg-slate-50 p-3 text-sm"><p>{e.answer}</p>{e.source?<p className="mt-2 text-xs text-slate-500">Source: {e.source}</p>:null}</div></div>)}{pending?<p className="text-xs text-slate-500">Checking account records...</p>:null}</div>
  <form onSubmit={e=>{e.preventDefault();void ask(question);}} className="mt-3 flex gap-2"><input aria-label="Ask about this practice" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={300} placeholder="Ask about this practice" className="h-11 min-w-0 flex-1 rounded-xl border px-3 text-sm"/><button disabled={pending||!question.trim()} className="h-11 rounded-xl bg-[#10263E] px-4 text-sm text-white disabled:opacity-50">Ask</button></form>
 </section>;
}
