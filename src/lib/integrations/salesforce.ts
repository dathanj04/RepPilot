import { z } from "zod";
export function salesforceConfigured(){return Boolean(process.env.SALESFORCE_CLIENT_ID&&process.env.SALESFORCE_CLIENT_SECRET);}
const login=()=>process.env.SALESFORCE_SANDBOX==="true"?"https://test.salesforce.com":"https://login.salesforce.com";
export function salesforceInstance(raw:string){
 const url=new URL(raw);
 if(url.protocol!=="https:"||url.username||url.password||url.port||url.pathname!=="/"||url.search||url.hash||!url.hostname.endsWith(".salesforce.com"))throw Error("Invalid Salesforce instance.");
 return url.origin;
}
export function salesforceAuthorizeUrl(state:string,redirectUri:string,challenge:string){
 const url=new URL("/services/oauth2/authorize",login());
 url.search=new URLSearchParams({response_type:"code",client_id:process.env.SALESFORCE_CLIENT_ID??"",redirect_uri:redirectUri,scope:"api refresh_token",state,code_challenge:challenge,code_challenge_method:"S256"}).toString();
 return url.toString();
}
const tokenSchema=z.object({access_token:z.string().min(20).max(4096),refresh_token:z.string().min(1).max(4096).optional(),instance_url:z.string(),id:z.string().optional()});
export async function exchangeSalesforce(grant:{code:string;redirectUri:string;verifier:string}|{refreshToken:string},request:typeof fetch=fetch){
 if(!salesforceConfigured())throw Error("Salesforce OAuth not configured.");
 const body=new URLSearchParams({client_id:process.env.SALESFORCE_CLIENT_ID!,client_secret:process.env.SALESFORCE_CLIENT_SECRET!,...("code" in grant?{grant_type:"authorization_code",code:grant.code,redirect_uri:grant.redirectUri,code_verifier:grant.verifier}:{grant_type:"refresh_token",refresh_token:grant.refreshToken})});
 const response=await request(login()+"/services/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("Salesforce authorization unavailable.");
 const data=tokenSchema.parse(await response.json());
 const refreshToken=data.refresh_token??("refreshToken" in grant?grant.refreshToken:null);
 if(!refreshToken)throw Error("Refresh permission required.");
 return {accessToken:data.access_token,refreshToken,instance:salesforceInstance(data.instance_url)};
}
const accountSchema=z.object({IsPersonAccount:z.boolean().optional(),Id:z.string().regex(/^[a-zA-Z0-9]{15}(?:[a-zA-Z0-9]{3})?$/),Name:z.string(),BillingCity:z.string().nullable().optional(),BillingState:z.string().nullable().optional(),Website:z.string().nullable().optional(),BillingStreet:z.string().nullable().optional(),BillingPostalCode:z.string().nullable().optional()});
const resultSchema=z.object({records:z.array(accountSchema),done:z.boolean(),nextRecordsUrl:z.string().optional()});
export async function readSalesforceAccounts(credential:{instance:string;accessToken:string},cursor?:string,request:typeof fetch=fetch){
 const origin=salesforceInstance(credential.instance);
 const url=new URL("/services/data/v65.0/query",origin);
 if(cursor){if(!/^\/services\/data\/v65\.0\/query\/[A-Za-z0-9_-]{1,200}$/.test(cursor))throw Error("Invalid query cursor.");url.pathname=cursor;}
 else url.searchParams.set("q","SELECT Id, Name, BillingCity, BillingState, Website, IsPersonAccount FROM Account WHERE IsPersonAccount = false ORDER BY Id");
 const response=await request(url,{headers:{Authorization:"Bearer "+credential.accessToken,"Sforce-Query-Options":"batchSize=200"},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(response.status===401)throw new SalesforceSessionExpired();
 if(!response.ok)throw Error("Salesforce account read unavailable.");
 const data=resultSchema.parse(await response.json());
 return {accounts:data.records.filter(a=>a.IsPersonAccount===false).map(a=>({id:a.Id,name:a.Name,city:a.BillingCity??"",state:a.BillingState??"",website:a.Website??""})),next:data.done?null:data.nextRecordsUrl??null};
}

export class SalesforceSessionExpired extends Error {}
export async function readSalesforcePractice(credential:{instance:string;accessToken:string},id:string,request:typeof fetch=fetch){
 if(!/^[a-zA-Z0-9]{18}$/.test(id))throw Error("Invalid Salesforce account id.");
 const url=new URL("/services/data/v65.0/query",salesforceInstance(credential.instance));
 url.searchParams.set("q","SELECT Id, Name, BillingStreet, BillingCity, BillingState, BillingPostalCode, IsPersonAccount FROM Account WHERE Id = '"+id+"' LIMIT 1");
 const response=await request(url,{headers:{Authorization:"Bearer "+credential.accessToken},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(response.status===401)throw new SalesforceSessionExpired();
 if(!response.ok)throw Error("Salesforce business account could not be verified.");
 const record=resultSchema.parse(await response.json()).records[0];
 if(!record||record.Id!==id||record.IsPersonAccount!==false)throw Error("Only verified business accounts can be imported.");
 return {id:record.Id,name:record.Name,street:record.BillingStreet??"",city:record.BillingCity??"",state:record.BillingState??"",zip:record.BillingPostalCode??""};
}
