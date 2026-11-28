"use client";
import {useState} from "react";
import {saveKpiAction} from "@/lib/kpi-actions";
import {kpiMetrics,type KpiGoal} from "@/lib/domain/management-kpis";
import {regions} from "@/lib/domain/outreach-playbooks";
export function KpiEditor({goal,territories,members}:{goal?:KpiGoal;territories:{id:string;name:string}[];members:{id:string;name:string}[]}){
 const [scope,setScope]=useState<KpiGoal["scope"]>(goal?.scope??"organization");
 const [scopeId,setScopeId]=useState(goal?.scopeId??"");
 const [metric,setMetric]=useState<KpiGoal["metric"]>(goal?.metric??"visits");
 const [period,setPeriod]=useState<KpiGoal["period"]>(goal?.period??"day");
 const options=scope==="region"?Object.keys(regions).map(r=>({id:r,name:r})):scope==="territory"?territories:scope==="representative"?members:[];
 return <form action={saveKpiAction} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
 <h2 className="font-semibold">{goal?"Edit KPI goal":"Create KPI goal"}</h2><input type="hidden" name="id" value={goal?.id??""}/>
 <label className="grid gap-1 text-sm">Metric<select name="metric" value={metric} onChange={e=>{const m=e.target.value as KpiGoal["metric"];setMetric(m);if(m==="coverage")setPeriod("month");}} className="h-11 rounded-xl border px-3">{Object.entries(kpiMetrics).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label className="grid gap-1 text-sm">Scope<select name="scope" value={scope} onChange={e=>{setScope(e.target.value as KpiGoal["scope"]);setScopeId("");}} className="h-11 rounded-xl border px-3">{["organization","region","territory","representative"].map(s=><option key={s} value={s}>{s}</option>)}</select></label>
 {scope==="organization"?<input type="hidden" name="scopeId" value=""/>:<label className="grid gap-1 text-sm">Select {scope}<select name="scopeId" required value={scopeId} onChange={e=>setScopeId(e.target.value)} className="h-11 rounded-xl border px-3"><option value="">Choose…</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
 <label className="grid gap-1 text-sm">Period<select name="period" value={period} onChange={e=>setPeriod(e.target.value as KpiGoal["period"])} className="h-11 rounded-xl border px-3">{(metric==="coverage"?["month"]:["day","week","month"]).map(p=><option key={p}>{p}</option>)}</select></label>
 <label className="grid gap-1 text-sm">Target<input name="target" type="number" min={1} max={metric==="coverage"||metric==="followUps"?100:1000000} step={1} required defaultValue={goal?.target??10} className="h-11 rounded-xl border px-3"/></label>
 <button className="h-11 rounded-xl bg-[#10263E] text-white text-sm">Save goal</button>
 </form>;
}
