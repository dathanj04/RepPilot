import {PHYSICAL_VISIT_TYPES} from "./catalog";
import {effectiveVisitFrequency} from "./visit-frequency";
const DAY=86400000;
const engagementTypes=new Set([...PHYSICAL_VISIT_TYPES,"phone_call","virtual_meeting","follow_up"]);
type Account={id:string;name:string;lastVisitAt:Date|null;visitFrequencyDays:number|null};
type Interaction={accountId:string;occurredAt:Date;type:string;outcome:string|null};
type Task={accountId:string|null;dueDate:Date|null};
type Lunch={accountId:string;slotStartsAt:Date;status:string};
export function predictiveOutreach(input:{accounts:Account[];interactions:Interaction[];tasks:Task[];lunches:Lunch[];now:Date;defaultDays:number}){
 const now=+input.now;
 const activity=new Map<string,{recent:number;previous:number}>();
 for(const i of input.interactions){
 const age=now-+i.occurredAt;
 if(age<0||age>=60*DAY||!engagementTypes.has(i.type)||!(i.outcome==="completed"||i.outcome===null))continue;
 const counts=activity.get(i.accountId)??{recent:0,previous:0};
 if(age<30*DAY)counts.recent++;else counts.previous++;
 activity.set(i.accountId,counts);
 }
 const taskMap=new Map<string,Task[]>();
 for(const t of input.tasks){if(t.accountId){const list=taskMap.get(t.accountId)??[];list.push(t);taskMap.set(t.accountId,list);}}
 const lunchMap=new Map<string,number>();
 for(const l of input.lunches){const date=+l.slotStartsAt;if(date>now&&date<=now+7*DAY&&["CONFIRMED","SCHEDULED"].includes(l.status))lunchMap.set(l.accountId,Math.min(date,lunchMap.get(l.accountId)??Infinity));}
 return input.accounts.flatMap(a=>{
 const interval=effectiveVisitFrequency(a.visitFrequencyDays,input.defaultDays);
 const last=a.lastVisitAt&&+a.lastVisitAt<=now?+a.lastVisitAt:null;
 const counts=activity.get(a.id)??{recent:0,previous:0};
 const decline=counts.previous>=3&&counts.recent<=counts.previous/2;
 const tasks=taskMap.get(a.id)??[];
 const earliest=Math.min(Infinity,...tasks.map(t=>t.dueDate?+t.dueDate:Infinity));
 const lunch=lunchMap.get(a.id);
 const signals:{code:string;points:number;reason:string;action:string}[]=[];
 if(earliest<now)signals.push({code:"overdue",points:100,reason:"An open commitment is overdue.",action:"Review and complete outstanding commitments."});
 else if(earliest<=now+2*DAY)signals.push({code:"due_soon",points:80,reason:"An open commitment is due within 48 hours.",action:"Prepare the upcoming follow-up."});
 if(lunch!==undefined)signals.push({code:"lunch",points:65,reason:"An educational lunch is scheduled within seven days.",action:"Prepare for the scheduled lunch; avoid duplicate invitations."});
 if(last!==null&&now-last>=interval*DAY)signals.push({code:"cadence",points:40+Math.min(20,Math.floor((now-last)/DAY-interval)),reason:"The configured "+interval+"-day visit interval has elapsed.",action:"Review whether a return visit is appropriate."});
 if(decline)signals.push({code:"decline",points:25,reason:counts.recent+" recorded engagements in the last 30 days versus "+counts.previous+" in the previous 30.",action:"Check whether the practice needs renewed outreach."});
 if(last===null&&counts.recent===0)signals.push({code:"intro",points:20,reason:"No physical visit or recent qualifying engagement is recorded.",action:"Review the practice for introductory outreach."});
 if(!signals.length)return [];
 signals.sort((a,b)=>b.points-a.points);
 return [{id:a.id,name:a.name,priority:signals[0].points>=80?"urgent":signals[0].points>=40?"high":"review",score:signals[0].points,action:signals[0].action,signals,recent:counts.recent,previous:counts.previous,interval,daysSinceVisit:last===null?null:Math.floor((now-last)/DAY),earliest}];
 }).sort((a,b)=>b.score-a.score||(a.earliest===b.earliest?0:a.earliest<b.earliest?-1:1)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
