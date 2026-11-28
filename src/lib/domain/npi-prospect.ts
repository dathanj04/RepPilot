import {z} from "zod";
export const prospectSchema=z.object({name:z.string().trim().min(2).max(160),street:z.string().trim().min(2).max(200),city:z.string().trim().min(2).max(100),state:z.string().regex(/^[A-Z]{2}$/),zip:z.string().regex(/^\d{5}(?:-\d{4})?$/)});
export type Prospect=z.infer<typeof prospectSchema>;
const norm=(s:string)=>s.toUpperCase().replace(/[^A-Z0-9 ]/g," ").replace(/\bSTREET\b/g,"ST").replace(/\bROAD\b/g,"RD").replace(/\bDRIVE\b/g,"DR").replace(/\bAVENUE\b/g,"AVE").replace(/\bBOULEVARD\b/g,"BLVD").replace(/\bSUITE\b/g,"STE").replace(/\s+/g," ").trim();
const str=(v:unknown)=>typeof v==="string"?v.trim().slice(0,250):"";
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const arr=(v:unknown)=>Array.isArray(v)?v.slice(0,100):[];
export function parseNpiProspects(body:unknown,prospect:Prospect){
 return arr(obj(body).results).flatMap(raw=>{
 const row=obj(raw),basic=obj(row.basic),npi=String(row.number??"");
 if(!/^\d{10}$/.test(npi)||row.enumeration_type!=="NPI-2"||basic.status!=="A")return [];
 const name=str(basic.organization_name);if(!name)return [];
 const addresses=[...arr(row.addresses),...arr(row.practiceLocations)].map(obj).filter(a=>(a.address_purpose==="LOCATION"||a.address_purpose===undefined)&&str(a.country_code)==="US"&&str(a.state)===prospect.state&&str(a.postal_code).slice(0,5)===prospect.zip.slice(0,5)&&norm(str(a.city))===norm(prospect.city));
 const location=addresses.find(a=>norm(str(a.address_1)+" "+str(a.address_2))===norm(prospect.street))??addresses.find(a=>norm(str(a.address_1))===norm(prospect.street));
 if(!location)return [];
 const aliases=arr(row.other_names).map(x=>str(obj(x).organization_name)).filter(Boolean);
 const sameName=[name,...aliases].some(n=>norm(n)===norm(prospect.name));
 const taxonomies=arr(row.taxonomies).map(x=>str(obj(x).desc)).filter(Boolean);
 return [{npi,name,aliases,match:sameName?"Name and address match":"Address match only; review identity",address:[str(location.address_1),str(location.address_2),str(location.city),str(location.state),str(location.postal_code)].filter(Boolean).join(", "),phone:str(location.telephone_number),fax:str(location.fax_number),taxonomies:[...new Set(taxonomies)].slice(0,12),updated:str(basic.last_updated)}];
 }).slice(0,10);
}
