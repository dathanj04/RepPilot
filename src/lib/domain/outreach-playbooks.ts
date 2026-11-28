import {z} from "zod";
export const regions={Northeast:"CT ME MA NH RI VT NJ NY PA",Midwest:"IL IN MI OH WI IA KS MN MO NE ND SD",South:"DE FL GA MD NC SC VA DC WV AL KY MS TN AR LA OK TX",West:"AZ CO ID MT NV NM UT WY AK CA HI OR WA"} as const;
export const stateCodes=Object.values(regions).join(" ").split(" ");
export type Region=keyof typeof regions;
export function regionForState(state:string){const code=state.trim().toUpperCase();return (Object.keys(regions) as Region[]).find(r=>regions[r].split(" ").includes(code))??null;}
export const playbookSchema=z.object({id:z.string().uuid(),title:z.string().trim().min(1).max(120),specialty:z.string().trim().max(100),region:z.enum(["","Northeast","Midwest","South","West"]).default(""),state:z.string().refine(s=>s===""||stateCodes.includes(s)).default(""),territoryId:z.string().max(100).default(""),objective:z.string().trim().min(1).max(500),cadenceDays:z.number().int().min(1).max(365),talkingPoints:z.array(z.string().trim().min(1).max(250)).max(10),resources:z.array(z.string().trim().min(1).max(250)).max(10),followUps:z.array(z.string().trim().min(1).max(250)).max(10),status:z.enum(["DRAFT","PUBLISHED","ARCHIVED"])});
export type OutreachPlaybook=z.infer<typeof playbookSchema>;
export function matchingPlaybooks(playbooks:OutreachPlaybook[],specialty:string,location:{state:string;territoryId:string|null}={state:"",territoryId:null}){
 const normalized=specialty.trim().toLowerCase(),state=location.state.trim().toUpperCase(),region=regionForState(state);
 const rank=(p:OutreachPlaybook)=>p.territoryId?3:p.state?2:p.region?1:0;
 return playbooks.filter(p=>p.status==="PUBLISHED"&&(!p.specialty||p.specialty.toLowerCase()===normalized)&&(!p.region||p.region===region)&&(!p.state||p.state===state)&&(!p.territoryId||p.territoryId===location.territoryId)).sort((a,b)=>rank(b)-rank(a)||Number(Boolean(b.specialty))-Number(Boolean(a.specialty))||a.title.localeCompare(b.title));
}
export function playbookLines(value:FormDataEntryValue|null){return String(value??"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);}
