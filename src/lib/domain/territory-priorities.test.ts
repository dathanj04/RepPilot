import { describe, expect, it } from "vitest";
import { territoryPriorities } from "./territory-priorities";
const now = new Date("2026-11-27T18:00:00Z");
const account = (id: string, lastVisitAt: Date | null = null) => ({ id, name: id, lastVisitAt });
describe("territory priorities", () => {
  it("ranks overdue, near-term, approved lunch, stale and new accounts", () => {
    const accounts = [account("new"), account("recent", now), account("stale", new Date("2026-11-01")), account("lunch"), account("soon"), account("overdue")];
    const tasks = [{ accountId: "overdue", title: "Send material", dueDate: new Date("2026-11-26") }, { accountId: "soon", title: "Call", dueDate: new Date("2026-11-28") }];
    const lunches = [{ accountId: "lunch", slotStartsAt: new Date("2026-11-29"), status: "CONFIRMED" }];
    expect(territoryPriorities(accounts, tasks, lunches, now, 14).map(a => a.id)).toEqual(["overdue","soon","lunch","stale","new"]);
  });
  it("excludes unrelated tasks and canceled lunches and recent visits", () => {
    expect(territoryPriorities([account("recent", now)], [{accountId:"other",title:"Call",dueDate:now}], [{accountId:"recent",slotStartsAt:new Date("2026-11-29"),status:"CANCELED"}], now, 14)).toEqual([]);
  });
  it("uses workspace cadence and limits the list to five", () => {
    const accounts = Array.from({length:7}, (_,i) => account(String(i), new Date("2026-11-15")));
    expect(territoryPriorities(accounts, [], [], now, 10).map(a=>a.id)).toEqual(["0","1","2","3","4"]);
    expect(territoryPriorities(accounts, [], [], now, 20)).toEqual([]);
  });
});
