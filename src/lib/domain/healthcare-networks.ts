import {z} from "zod";
import {effectiveVisitFrequency} from "./visit-frequency";
export const networkSchema=z.object({id:z.string().uuid(),name:z.string().trim().min(2).max(160),kind:z.enum(["health_system","physician_group","provider_network","other"]),evidence:z.string().trim().min(5).max(500),accountIds:z.array(z.string().min(1).max(120)).max(500)});
export type HealthcareNetwork=z.infer<typeof networkSchema>;
export function networkCoverage(network:HealthcareNetwork,accounts:{id:string;status:string;lastVisitAt:Date|null;visitFrequencyDays:number|null}[],now:Date,defaultDays:number){
 const ids=new Set(network.accountIds);
 const linked=accounts.filter(a=>ids.has(a.id)),active=linked.filter(a=>a.status==="ACTIVE");
 const covered=active.filter(a=>a.lastVisitAt!==null&&a.lastVisitAt<=now&&+now-+a.lastVisitAt<effectiveVisitFrequency(a.visitFrequencyDays,defaultDays)*86400000).length;
 return {linked:linked.length,active:active.length,covered,due:active.length-covered,coverage:active.length?100*covered/active.length:null,unavailable:ids.size-linked.length};
}
