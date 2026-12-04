import { BILLING_PLANS } from "./paid-access";
export type RoiInputs={reps:number;weeks:number;miles:number;costPerMile:number;mileReduction:number;adminHours:number;hourlyCost:number;hoursReduction:number;visits:number;visitIncrease:number;conversion:number;valuePerConversion:number;annual:boolean;includeTime:boolean;includeRevenue:boolean};
export const initialRoi:RoiInputs={reps:5,weeks:48,miles:250,costPerMile:0.65,mileReduction:10,adminHours:5,hourlyCost:35,hoursReduction:20,visits:20,visitIncrease:10,conversion:10,valuePerConversion:250,annual:true,includeTime:true,includeRevenue:false};
export function calculateRoi(i:RoiInputs){
 const reps=Math.max(1,Math.min(100,Math.round(i.reps)||1));
 const n=(v:number,max:number)=>Number.isFinite(v)?Math.max(0,Math.min(max,v)):0;
 const weeks=n(i.weeks,52),milesSaved=reps*weeks*n(i.miles,10000)*n(i.mileReduction,100)/100;
 const hoursSaved=reps*weeks*n(i.adminHours,168)*n(i.hoursReduction,100)/100;
 const visitsAdded=reps*weeks*n(i.visits,1000)*n(i.visitIncrease,100)/100;
 const drivingSavings=milesSaved*n(i.costPerMile,100);
 const timeValue=hoursSaved*n(i.hourlyCost,10000);
 const contribution=visitsAdded*n(i.conversion,100)/100*n(i.valuePerConversion,1000000);
 const plan=reps===1?(i.annual?BILLING_PLANS.annual:BILLING_PLANS.monthly):(i.annual?BILLING_PLANS.team_annual:BILLING_PLANS.team_monthly);
 const cost=reps*plan.cents/100*(i.annual?1:12);
 const benefits=drivingSavings+(i.includeTime?timeValue:0)+(i.includeRevenue?contribution:0);
 const net=benefits-cost;
 return {reps,milesSaved,hoursSaved,visitsAdded,drivingSavings,timeValue,contribution,cost,benefits,net,roi:cost?net/cost*100:0,paybackMonths:benefits>0?cost/(benefits/12):null,plan:plan.label};
}
