import {describe,it,expect} from "vitest";
import {calculateRoi,initialRoi} from "./roi";
describe("ROI calculator",()=>{
 it("uses published Team rates",()=>{expect(calculateRoi(initialRoi).cost).toBe(1920);expect(calculateRoi({...initialRoi,annual:false}).cost).toBe(2304);});
 it("uses Business rates for one rep",()=>{expect(calculateRoi({...initialRoi,reps:1}).cost).toBe(480);});
 it("separates time and incremental contribution",()=>{const r=calculateRoi({...initialRoi,includeTime:false,includeRevenue:false});expect(r.benefits).toBe(r.drivingSavings);expect(r.net).toBe(r.benefits-r.cost);});
 it("handles zero benefits",()=>{const r=calculateRoi({...initialRoi,mileReduction:0,includeTime:false,includeRevenue:false});expect(r.roi).toBe(-100);expect(r.paybackMonths).toBeNull();});
});
