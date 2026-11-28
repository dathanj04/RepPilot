import {z} from "zod";
import {regionForState} from "./outreach-playbooks";
export const hierarchyNodeSchema=z.object({userId:z.string().min(1).max(120),level:z.enum(["national","regional","territory","representative"]),managerId:z.string().max(120).nullable(),regions:z.array(z.enum(["South","West","Midwest","Northeast"])).max(4),territoryIds:z.array(z.string().min(1).max(120)).max(100)});
export type HierarchyNode=z.infer<typeof hierarchyNodeSchema>;
const ranks={national:0,regional:1,territory:2,representative:3};
export function validateHierarchy(nodes:HierarchyNode[],members:Set<string>,territories:Set<string>){
 const map=new Map(nodes.map(n=>[n.userId,n]));
 if(map.size!==nodes.length)return false;
 return nodes.every(n=>{
 if(!members.has(n.userId)||n.territoryIds.some(id=>!territories.has(id)))return false;
 if(n.level==="national")return n.managerId===null&&!n.regions.length&&!n.territoryIds.length;
 if(n.level==="regional"&&(!n.regions.length||n.territoryIds.length))return false;
 if(n.level==="territory"&&(!n.territoryIds.length||!n.regions.length))return false;
 if(n.level==="representative"&&(n.regions.length||n.territoryIds.length))return false;
 const parent=n.managerId?map.get(n.managerId):null;
 if(!parent||ranks[parent.level]>=ranks[n.level])return false;
 if(parent.level!=="national"&&n.regions.some(r=>!parent.regions.includes(r)))return false;
 if(parent.level==="territory"&&n.territoryIds.some(t=>!parent.territoryIds.includes(t)))return false;
 return true;
 });
}
export function hierarchyAllows(node:HierarchyNode|undefined,account:{state:string;territoryId:string|null;assignedUserIds:string[]}){
 if(!node)return false;
 if(node.level==="national")return true;
 if(node.level==="representative")return account.assignedUserIds.includes(node.userId);
 const region=regionForState(account.state);
 if(!region||!node.regions.includes(region))return false;
 return node.level==="regional"||!!account.territoryId&&node.territoryIds.includes(account.territoryId);
}
// Planning-only: this predicate must never grant permissions by itself.
