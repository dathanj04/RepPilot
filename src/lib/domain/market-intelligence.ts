import {regionForState,stateCodes} from "./outreach-playbooks";
import {effectiveVisitFrequency} from "./visit-frequency";
type Practice={id:string;state:string;specialty:string;providerCount:number;lastVisitAt:Date|null;visitFrequencyDays:number|null;assignments:{userId:string}[]};
export function marketIntelligence(accounts:Practice[],now:Date,defaultDays:number){
 const groups=new Map<string,Practice[]>();
 for(const a of accounts){const state=a.state.trim().toUpperCase();const key=stateCodes.includes(state)?state:"Unknown";const group=groups.get(key)??[];group.push(a);groups.set(key,group);}
 return [...groups].map(([state,list])=>{
 const covered=list.filter(a=>a.lastVisitAt&&a.lastVisitAt<=now&&+now-+a.lastVisitAt<effectiveVisitFrequency(a.visitFrequencyDays,defaultDays)*86400000).length;
 const specialties=new Map<string,number>();
 for(const a of list){const key=a.specialty.trim()||"Unspecified";specialties.set(key,(specialties.get(key)??0)+1);}
 return {state,region:regionForState(state)??"Unknown",practices:list.length,recordedProviders:list.reduce((n,a)=>n+Math.max(0,a.providerCount),0),covered,coverage:100*covered/list.length,unassigned:list.filter(a=>!a.assignments.length).length,neverVisited:list.filter(a=>!a.lastVisitAt).length,specialties:[...specialties].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5)};
 }).sort((a,b)=>b.practices-a.practices||a.state.localeCompare(b.state));
}
