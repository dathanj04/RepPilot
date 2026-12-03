import {describe,it,expect,vi,afterEach} from "vitest";
import {defaultFieldPreferences,loadFieldPreferences,navigationLink} from "./field-preferences";
afterEach(()=>vi.unstubAllGlobals());
describe("personal field defaults",()=>{
 it("uses safe defaults and preserves legacy choices",()=>{
  vi.stubGlobal("localStorage",{getItem:()=>JSON.stringify({minutes:45,navigation:"apple",startId:"a"})});
  expect(loadFieldPreferences("user")).toEqual({...defaultFieldPreferences,minutes:45,navigation:"apple",startId:"a"});
 });
 it("restores map layers and calendar preference only from valid values",()=>{
  vi.stubGlobal("localStorage",{getItem:()=>JSON.stringify({mapView:"list",zipcodes:true,counties:true,traffic:"false",saveDestination:"calendar",minutes:-1})});
  expect(loadFieldPreferences("user")).toEqual({...defaultFieldPreferences,mapView:"list",zipcodes:true,counties:true,saveDestination:"calendar"});
 });
 it("generates the selected navigation provider",()=>{
  expect(navigationLink({lat:1,lng:2},"apple")).toContain("maps.apple.com");
  expect(navigationLink({lat:1,lng:2},"waze")).toContain("waze.com");
 });
});
