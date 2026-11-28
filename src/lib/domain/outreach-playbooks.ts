import {z} from "zod";
export const playbookSchema=z.object({id:z.string().uuid(),title:z.string().trim().min(1).max(120),specialty:z.string().trim().max(100),objective:z.string().trim().min(1).max(500),cadenceDays:z.number().int().min(1).max(365),talkingPoints:z.array(z.string().trim().min(1).max(250)).max(10),resources:z.array(z.string().trim().min(1).max(250)).max(10),followUps:z.array(z.string().trim().min(1).max(250)).max(10),status:z.enum(["DRAFT","PUBLISHED","ARCHIVED"])});
export type OutreachPlaybook=z.infer<typeof playbookSchema>;
export function matchingPlaybooks(playbooks:OutreachPlaybook[],specialty:string){
 const normalized=specialty.trim().toLowerCase();
 return playbooks.filter(p=>p.status==="PUBLISHED"&&(!p.specialty||p.specialty.toLowerCase()===normalized)).sort((a,b)=>Number(Boolean(b.specialty))-Number(Boolean(a.specialty))||a.title.localeCompare(b.title));
}
export function playbookLines(value:FormDataEntryValue|null){return String(value??"").split(/\r?\n/).map(s=>s.trim()).filter(Boolean);}
