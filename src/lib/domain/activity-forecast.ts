export function activityForecast(input:{observed:number;elapsedDays:number;totalDays:number;target:number|null;reps:number;visitsPerDay:number;remainingWorkdays:number}){
 const {observed,elapsedDays,totalDays,target,reps,visitsPerDay,remainingWorkdays}=input;
 const valid=Number.isFinite(observed)&&observed>=0&&elapsedDays>=7&&totalDays>=elapsedDays;
 const projected=valid?Math.round(observed/elapsedDays*totalDays):null;
 const capacity=Math.max(0,Math.floor(reps))*Math.max(0,Math.floor(visitsPerDay))*Math.max(0,Math.floor(remainingWorkdays));
 return {projected,capacity,scenarioTotal:observed+capacity,targetGap:target===null?null:Math.max(0,target-observed),assumption:"Constant calendar-day activity rate; not a referral or revenue forecast."};
}
