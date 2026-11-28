import {describe,it,expect} from "vitest";
import {workflowSuggestions,type WorkflowRule,type WorkflowEvent} from "./workflow-automation";
const rule:WorkflowRule={id:"c2f55e0a-2ce2-4f90-8224-624ddcaf18de",trigger:"visit_due",enabled:true,region:"South",territoryId:"",representativeId:""};
const event:WorkflowEvent={trigger:"visit_due",sourceId:"account-a",occurrence:"2026-11-28",accountId:"account-a",state:"TX",territoryId:"t",representativeId:"u"};
describe("workflow suggestions",()=>{
 it("deduplicates overlapping rules",()=>expect(workflowSuggestions([rule,{...rule,region:""}],[event,event])).toHaveLength(1));
 it("excludes disabled rules and wrong geography",()=>{expect(workflowSuggestions([{...rule,enabled:false}],[event])).toEqual([]);expect(workflowSuggestions([rule],[{...event,state:"NY"}])).toEqual([]);});
});
