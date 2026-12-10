import { describe, expect, it } from "vitest";
import { loginWindows, selectLoginMembership } from "./platform-analytics";
describe("platform login routing", () => {
  const rep = { role: { key: "REP" } };
  const admin = { role: { key: "PLATFORM_ADMIN" } };
  it("prioritizes only an existing platform administrator membership", () => {
    expect(selectLoginMembership([rep, admin])).toBe(admin);
    expect(selectLoginMembership([rep])).toBe(rep);
    expect(selectLoginMembership([])).toBeUndefined();
  });
  it("uses UTC calendar day and rolling 7 and 30 day windows", () => {
    const windows = loginWindows(new Date("2026-12-10T17:35:00Z"));
    expect(windows.today.toISOString()).toBe("2026-12-10T00:00:00.000Z");
    expect(windows.week.toISOString()).toBe("2026-12-03T17:35:00.000Z");
    expect(windows.month.toISOString()).toBe("2026-11-10T17:35:00.000Z");
  });
});
