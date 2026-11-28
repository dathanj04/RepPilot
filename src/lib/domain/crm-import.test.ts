import { describe, expect, it } from "vitest";
import { reviewedPractice, possiblePracticeDuplicates } from "./crm-import";
const company={name:"Example Pediatrics",street:"100 Main St",city:"Frisco",state:"TX",zip:"75034"};
describe("reviewed CRM import",()=>{
 it("requires complete address and specialty",()=>{
  expect(()=>reviewedPractice({...company,zip:""},"Pediatrics")).toThrow();
  expect(()=>reviewedPractice(company," ")).toThrow();
  expect(reviewedPractice(company," Pediatrics ").specialty).toBe("Pediatrics");
 });
 it("flags shared addresses and similar names for human review",()=>{
  expect(possiblePracticeDuplicates(company,[{...company,id:"1",name:"Other Clinic"},{...company,id:"2",street:"200 Main St"},{...company,id:"3",name:"Different Clinic",street:"300 Main St"}]).map(a=>a.id)).toEqual(["1","2"]);
 });
});
