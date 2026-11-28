export const copilotIntents=["coverage","activity","followups","goals","referrals"] as const;
export type CopilotIntent=typeof copilotIntents[number];
type Metrics={accounts:number;coverage:number|null;due:number;unassigned:number;visits:number;lunches:number;overdue:number;followUpRate:number|null};
export function managementAnswer(intent:CopilotIntent,m:Metrics,goals:{met:number;below:number;unavailable:number},scope:string){
 const pct=(n:number|null)=>n===null?"Unavailable":n.toFixed(1)+"%";
 switch(intent){
 case "coverage":return scope+": "+m.accounts+" active practices; current coverage "+pct(m.coverage)+". "+m.due+" practices due for review and "+m.unassigned+" unassigned.";
 case "activity":return scope+": "+m.visits+" recorded physical visits and "+m.lunches+" completed lunch bookings in the selected period.";
 case "followups":return scope+": "+m.overdue+" currently overdue tasks. Completion of eligible due tasks during the selected period: "+pct(m.followUpRate)+".";
 case "goals":return "Organization-wide configured goals: "+goals.met+" met, "+goals.below+" below full-period target and "+goals.unavailable+" unavailable. Goals use their own periods.";
 case "referrals":return "Verified organization-wide referral totals are unavailable. Outreach activity does not establish patient referral volume.";
 }
}
