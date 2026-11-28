export type ReferralSnapshot = {id:string;connectionId:string|null;externalOrganizationId:string|null;periodStart:Date;periodEnd:Date;syncedAt:Date;syncStatus:string;count30:number|null;count90:number|null;previousCount30:number|null;countSinceVisit:number|null};
type Source = {id:string;provider:string;status:string;lastSyncStatus:string|null;lastSyncAt:Date|null;updatedAt:Date;credentialCiphertext:string|null};
type Mapping = {connectionId:string;externalOrganizationId:string;status:string;updatedAt:Date};
const DAY=86400000;
const count=(n:number|null)=>n!==null&&Number.isSafeInteger(n)&&n>=0?n:null;
export function referralIntelligence(input:{now:Date;snapshots:ReferralSnapshot[];connections:Source[];mappings:Mapping[]}){
 const {now}=input;
 const unavailable=(status:string)=>({status,provider:null,asOf:null,count30:null,count90:null,previous30:null,trend:null,history:[] as {date:string;count30:number}[]});
 const approved=input.mappings.filter(m=>m.status==="approved");
 if(approved.length!==1||input.mappings.some(m=>m.status==="ambiguous"))return unavailable(approved.length||input.mappings.some(m=>m.status==="ambiguous")?"Mapping needs review":"No approved referral source");
 const mapping=approved[0];
 const source=input.connections.find(c=>c.id===mapping.connectionId);
 if(!source||source.status!=="connected"||!source.credentialCiphertext)return unavailable("Source disconnected");
 const matching=input.snapshots.filter(s=>s.connectionId===source.id&&s.externalOrganizationId===mapping.externalOrganizationId).sort((a,b)=>+b.syncedAt-+a.syncedAt);
 const latest=matching[0];
 if(!latest)return unavailable("No verified referral snapshot");
 if(latest.syncStatus!=="verified"||(source.lastSyncStatus==="failed"&&source.lastSyncAt&&source.lastSyncAt>=latest.syncedAt))return unavailable("Last synchronization failed");
 const valid=(s:ReferralSnapshot)=>s.syncStatus==="verified"&&s.syncedAt<=now&&s.periodEnd<=s.syncedAt&&s.periodStart<s.periodEnd&&s.syncedAt>=mapping.updatedAt&&s.syncedAt>=source.updatedAt&&s.periodEnd.getTime()-s.periodStart.getTime()>=30*DAY;
 if(!valid(latest))return unavailable("Snapshot requires verification");
 if(+now-+latest.syncedAt>DAY||+now-+latest.periodEnd>DAY)return unavailable("Referral data is stale");
 const current=count(latest.count30),previous=count(latest.previousCount30),ninety=count(latest.count90);
 if(current===null)return unavailable("No verified 30-day count");
 const days=latest.periodEnd.getTime()-latest.periodStart.getTime();
 const history=matching.filter(valid).filter(s=>count(s.count30)!==null).reduce<{date:string;count30:number}[]>((rows,s)=>{const date=s.periodEnd.toISOString().slice(0,10);if(!rows.some(r=>r.date===date))rows.push({date,count30:s.count30!});return rows;},[]).slice(0,12).reverse();
 return {status:"Verified",provider:source.provider,asOf:latest.syncedAt.toISOString(),count30:current,count90:days>=90*DAY&&ninety!==null&&ninety>=current?ninety:null,previous30:days>=60*DAY?previous:null,trend:days>=60*DAY&&previous!==null?current-previous:null,history};
}
