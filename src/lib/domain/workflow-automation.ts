import {z} from "zod";
import {regionForState} from "./outreach-playbooks";
export const workflowTriggers=["overdue_task","visit_due","engagement_decline","upcoming_lunch","completed_lunch","new_assignment"] as const;
export const workflowRuleSchema=z.object({id:z.string().uuid(),trigger:z.enum(workflowTriggers),enabled:z.boolean(),region:z.enum(["","South","West","Midwest","Northeast"]),territoryId:z.string().max(120),representativeId:z.string().max(120)});
export type WorkflowRule=z.infer<typeof workflowRuleSchema>;
export type WorkflowEvent={trigger:typeof workflowTriggers[number];sourceId:string;occurrence:string;accountId:string;state:string;territoryId:string|null;representativeId:string};
export function workflowMatches(rule:WorkflowRule,event:WorkflowEvent){
 return rule.enabled&&rule.trigger===event.trigger&&(!rule.region||regionForState(event.state)===rule.region)&&(!rule.territoryId||rule.territoryId===event.territoryId)&&(!rule.representativeId||rule.representativeId===event.representativeId);
}
export function workflowSuggestions(rules:WorkflowRule[],events:WorkflowEvent[]){
 const unique=new Map<string,{key:string;event:WorkflowEvent}>();
 for(const event of events){
 if(!rules.some(r=>workflowMatches(r,event)))continue;
 const key=JSON.stringify([event.trigger,event.sourceId,event.occurrence,event.representativeId]);
 unique.set(key,{key,event});
 }
 return [...unique.values()].sort((a,b)=>a.key.localeCompare(b.key));
}
