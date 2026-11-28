import { accountIdentityKey } from "./accounts";
type Company={name:string;street:string;city:string;state:string;zip:string};
export function reviewedPractice(company:Company,specialty:string){
 const data={name:company.name.trim(),street:company.street.trim(),city:company.city.trim(),state:company.state.trim(),zip:company.zip.trim(),specialty:specialty.trim()};
 if(Object.values(data).some(v=>!v||v.length>250))throw Error("A complete company address and specialty are required.");
 return data;
}
const normalize=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
export function possiblePracticeDuplicates(company:Company,accounts:(Company&{id:string})[]){
 return accounts.filter(a=>accountIdentityKey(a)===accountIdentityKey(company)||(
 normalize(a.street)===normalize(company.street)&&normalize(a.zip).slice(0,5)===normalize(company.zip).slice(0,5)
 )||(normalize(a.name)===normalize(company.name)&&normalize(a.city)===normalize(company.city)&&normalize(a.state)===normalize(company.state)));
}
