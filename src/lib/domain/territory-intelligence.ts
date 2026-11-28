import { effectiveVisitFrequency } from "./visit-frequency";
import { PHYSICAL_VISIT_TYPES } from "./catalog";

type Account = { id:string; name:string; territoryId:string|null; lastVisitAt:Date|null; visitFrequencyDays:number|null; assignments:{userId:string}[] };
type Interaction = { accountId:string; userId:string; type:string; outcome:string|null; occurredAt:Date };
type Task = { ownerId:string; status:string; dueDate:Date|null; completedAt:Date|null };
type Member = { id:string; name:string };

export function territoryIntelligence(input:{accounts:Account[]; interactions:Interaction[]; tasks:Task[]; members:Member[]; territories:{id:string;name:string}[]; now:Date; monthStart:Date; defaultDays:number}) {
  const { accounts, interactions, tasks, members, territories, now, monthStart, defaultDays }=input;
  const monthVisits=interactions.filter(v=>v.occurredAt>=monthStart&&v.occurredAt<=now&&PHYSICAL_VISIT_TYPES.has(v.type)&&(v.outcome==="completed"||v.outcome===null));
  const dueAt=(a:Account)=>a.lastVisitAt?new Date(a.lastVisitAt.getTime()+effectiveVisitFrequency(a.visitFrequencyDays,defaultDays)*86400000):null;
  const due=accounts.filter(a=>{const d=dueAt(a);return d===null||d<=now;});
  const covered=(list:Account[])=>list.filter(a=>{const d=dueAt(a);return d!==null&&d>now&&a.lastVisitAt!<=now;}).length;
  const pct=(n:number,d:number)=>d?Math.round(100*n/d):null;
  const taskStats=(list:Task[])=>{
    const completed=list.filter(t=>t.status==="DONE"&&t.completedAt!==null&&t.completedAt>=monthStart&&t.completedAt<=now).length;
    const dueThisMonth=list.filter(t=>t.dueDate!==null&&t.dueDate>=monthStart&&t.dueDate<=now&&(t.status==="OPEN"||t.status==="DONE"));
    const fulfilled=dueThisMonth.filter(t=>t.status==="DONE"&&t.completedAt!==null&&t.completedAt<=now).length;
    return {completed,overdue:list.filter(t=>t.status==="OPEN"&&t.dueDate!==null&&t.dueDate<now).length,completionRate:pct(fulfilled,dueThisMonth.length),dueCount:dueThisMonth.length};
  };
  const gaps=due.slice().sort((a,b)=>(dueAt(a)?.getTime()??-Infinity)-(dueAt(b)?.getTime()??-Infinity)||a.name.localeCompare(b.name)).slice(0,10).map(a=>({id:a.id,name:a.name,neverVisited:!a.lastVisitAt,assigned:a.assignments.length>0}));
  const groups=[...territories.map(t=>({id:t.id,name:t.name,accounts:accounts.filter(a=>a.territoryId===t.id)})),{id:"unassigned",name:"No territory",accounts:accounts.filter(a=>!a.territoryId)}];
  return {total:accounts.length,covered:covered(accounts),coverage:pct(covered(accounts),accounts.length),due:due.length,unassigned:accounts.filter(a=>!a.assignments.length).length,visits:monthVisits.length,...taskStats(tasks),gaps,
    territories:groups.map(g=>({id:g.id,name:g.name,total:g.accounts.length,coverage:pct(covered(g.accounts),g.accounts.length),due:g.accounts.filter(a=>due.includes(a)).length})),
    representatives:members.map(m=>{const assigned=accounts.filter(a=>a.assignments.some(x=>x.userId===m.id));const visits=monthVisits.filter(v=>v.userId===m.id);const visited=new Set(visits.map(v=>v.accountId));return {id:m.id,name:m.name,assigned:assigned.length,visits:visits.length,uniqueAssignedVisited:assigned.filter(a=>visited.has(a.id)).length,...taskStats(tasks.filter(t=>t.ownerId===m.id))};})
  };
}
