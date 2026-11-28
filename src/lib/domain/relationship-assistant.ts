import { labelFor, ACTIVITIES } from "./catalog";
import type { relationshipIntelligence } from "./relationship-intelligence";
export const assistantIntents=["next_action","last_visit","follow_ups","engagement","referrals"] as const;
export type AssistantIntent=typeof assistantIntents[number];
export function inferAssistantIntent(question:string):AssistantIntent|null{
 const q=question.toLowerCase();
 if(/referral|conversion|patient/.test(q))return "referrals";
 if(/follow.?up|commitment|outstanding|overdue|resources/.test(q))return "follow_ups";
 if(/last visit|last meeting|last time|discuss/.test(q))return "last_visit";
 if(/activity|activities|engagement|how many|history|90 days/.test(q))return "engagement";
 if(/next|priorit|prepare|recommend|visit due|attention/.test(q))return "next_action";
 return null;
}
export function validAssistantIntent(value:unknown):AssistantIntent|null{
 if(value&&typeof value==="object"&&"intent" in value&&assistantIntents.includes(value.intent as AssistantIntent))return value.intent as AssistantIntent;
 return null;
}
export function relationshipAnswer(intent:AssistantIntent, facts:{metrics:ReturnType<typeof relationshipIntelligence>;lastVisit:{occurredAt:Date;completedActivities:string[]}|null;tasks:{title:string;dueDate:Date|null}[];timezone:string}){
 const m=facts.metrics;
 const date=(d:Date)=>new Intl.DateTimeFormat("en-US",{timeZone:facts.timezone,dateStyle:"medium"}).format(d);
 switch(intent){
 case "next_action":return {text:m.recommendation+" "+m.reason,source:"Account attention indicator"};
 case "last_visit":return {text:facts.lastVisit?"Last recorded physical visit: "+date(facts.lastVisit.occurredAt)+". Recorded activities: "+(facts.lastVisit.completedActivities.map(a=>labelFor(ACTIVITIES,a)).join(", ")||"None recorded")+". See history for notes.":"No qualifying physical visit recorded.",source:"Visit history"};
 case "follow_ups":return {text:m.openTasks+" open follow-ups; "+m.overdue+" overdue."+(facts.tasks.length?" First open items: "+facts.tasks.slice(0,5).map(t=>t.title+(t.dueDate?" (due "+date(t.dueDate)+")":" (no due date)")).join("; ")+".":""),source:"Open tasks"};
 case "engagement":return {text:"Trailing 90 days: "+m.physicalVisits+" recorded physical visits, "+m.engagements+" qualifying outreach interactions and "+m.completedLunches+" completed lunches.",source:"Recorded account activity"};
 case "referrals":return {text:"Verified referral intelligence is not available through this assistant. Visits, lunches and CRM opportunities are not evidence of patient referrals.",source:"Referral data availability"};
 }
}
