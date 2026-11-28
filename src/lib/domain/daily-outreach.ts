type Task = {id:string;title:string;dueDate:Date|null;accountId:string|null};
type Appointment = {id:string;accountId:string|null;name:string;startsAt:Date;endsAt:Date;kind:"lunch"|"meeting"};
type Priority = {id:string;name:string;heading:string;detail:string;rank:number};
type Theme = {id:string;title:string};
export function dailyOutreach(input:{now:Date;dayStart:Date;dayEnd:Date;tasks:Task[];appointments:Appointment[];priorities:Priority[];themes:Theme[];routeAccountIds:string[]}) {
 const {now,dayStart,dayEnd}=input;
 const appointments=input.appointments.filter(a=>a.startsAt<dayEnd&&a.endsAt>now&&a.endsAt>dayStart).sort((a,b)=>+a.startsAt-+b.startsAt);
 const dueTasks=input.tasks.filter(t=>t.dueDate!==null&&t.dueDate<dayEnd).sort((a,b)=>+a.dueDate!-+b.dueDate!);
 const reserved=new Set([...appointments.map(a=>a.accountId),...input.routeAccountIds]);
 const followUpAccounts=new Set(dueTasks.map(t=>t.accountId));
 const candidates=input.priorities.filter(p=>!reserved.has(p.id)&&!followUpAccounts.has(p.id)&&p.rank>=4);
 return {appointments,dueTasks:dueTasks.slice(0,5),dueCount:dueTasks.length,overdueCount:dueTasks.filter(t=>t.dueDate!<now).length,candidates,themes:input.themes.slice(0,3),routeCount:input.routeAccountIds.length};
}
export const OUTREACH_FOCUS = ["Protect scheduled appointments","Complete due follow-ups","Review suggested visits","Review monthly outreach themes"] as const;
export function availableFocus(plan:ReturnType<typeof dailyOutreach>):string[] {
 return [(plan.appointments.length||plan.routeCount)?OUTREACH_FOCUS[0]:null,plan.dueCount?OUTREACH_FOCUS[1]:null,plan.candidates.length?OUTREACH_FOCUS[2]:null,plan.themes.length?OUTREACH_FOCUS[3]:null].filter((v):v is NonNullable<typeof v>=>v!==null);
}
export function validateFocus(value:unknown,allowed:string[]):string|null {
 if(!value||typeof value!=="object"||!("focus" in value)||typeof value.focus!=="string"||!allowed.includes(value.focus))return null;
 return value.focus;
}
