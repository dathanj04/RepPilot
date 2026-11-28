import { z } from "zod";
const companySchema=z.object({id:z.string().regex(/^\d+$/),archived:z.boolean().optional(),properties:z.object({name:z.string().nullable().optional(),domain:z.string().nullable().optional(),city:z.string().nullable().optional(),state:z.string().nullable().optional(),address:z.string().nullable().optional(),zip:z.string().nullable().optional()})});
const listSchema=z.object({results:z.array(companySchema),paging:z.object({next:z.object({after:z.string()}).optional()}).optional()});
export function validHubSpotToken(token:string){return token.length>=20&&token.length<=512&&/^[A-Za-z0-9._-]+$/.test(token);}
export async function readHubSpotCompanies(token:string,after?:string,request:typeof fetch=fetch){
 if(!validHubSpotToken(token))throw Error("Invalid HubSpot credential.");
 const url=new URL("https://api.hubapi.com/crm/v3/objects/companies");
 url.searchParams.set("limit","50");url.searchParams.set("properties","name,domain,city,state");url.searchParams.set("archived","false");
 if(after){if(!/^\d{1,40}$/.test(after))throw Error("Invalid company page.");url.searchParams.set("after",after);}
 const response=await request(url,{headers:{Authorization:"Bearer "+token},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error(response.status===429?"HubSpot rate limit reached. Try again later.":"HubSpot company access could not be verified.");
 const parsed=listSchema.safeParse(await response.json());
 if(!parsed.success)throw Error("Unexpected HubSpot company response.");
 return {companies:parsed.data.results.filter(c=>!c.archived).map(c=>({id:c.id,name:c.properties.name??"",domain:c.properties.domain??"",city:c.properties.city??"",state:c.properties.state??""})),next:parsed.data.paging?.next?.after??null};
}

export async function readHubSpotCompany(token:string,id:string,request:typeof fetch=fetch){
 if(!validHubSpotToken(token)||!/^\d{1,40}$/.test(id))throw Error("Invalid HubSpot company request.");
 const url=new URL("https://api.hubapi.com/crm/v3/objects/companies/"+id);
 url.searchParams.set("properties","name,domain,city,state,address,zip");
 url.searchParams.set("archived","false");
 const response=await request(url,{headers:{Authorization:"Bearer "+token},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("Company could not be verified.");
 const company=companySchema.parse(await response.json());
 if(company.archived||company.id!==id)throw Error("Company unavailable.");
 return {id:company.id,name:company.properties.name??"",street:company.properties.address??"",city:company.properties.city??"",state:company.properties.state??"",zip:company.properties.zip??""};
}
