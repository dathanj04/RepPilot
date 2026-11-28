import {describe,it,expect} from "vitest";
import {hierarchyAllows,validateHierarchy,type HierarchyNode} from "./enterprise-hierarchy";
const root:HierarchyNode={userId:"a",level:"national",managerId:null,regions:[],territoryIds:[]};
const regional:HierarchyNode={userId:"b",level:"regional",managerId:"a",regions:["South"],territoryIds:[]};
describe("enterprise hierarchy planning",()=>{
 it("rejects missing users and self reporting",()=>{expect(validateHierarchy([root,regional],new Set(["a"]),new Set())).toBe(false);expect(validateHierarchy([root,{...regional,managerId:"b"}],new Set(["a","b"]),new Set())).toBe(false);});
 it("restricts regional and territory scope",()=>{expect(hierarchyAllows(regional,{state:"TX",territoryId:null,assignedUserIds:[]})).toBe(true);expect(hierarchyAllows(regional,{state:"NY",territoryId:null,assignedUserIds:[]})).toBe(false);expect(hierarchyAllows(undefined,{state:"TX",territoryId:null,assignedUserIds:[]})).toBe(false);});
});
