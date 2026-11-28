import { describe, expect, it } from "vitest";
import { accountEditScope, canEditTeamRecords, taskEditScope } from "./permissions";

const identity = { id: "rep-one", organizationId: "organization-one", roleKey: "REP" };

describe("organization isolation and role-scoped mutations", () => {
  it("keeps every role scoped to its current organization", () => {
    for (const roleKey of ["REP", "MANAGER", "ORG_ADMIN", "COMPLIANCE_ADMIN"]) {
      expect(accountEditScope({ ...identity, roleKey })).toHaveProperty("organizationId", "organization-one");
      expect(taskEditScope({ ...identity, roleKey })).toHaveProperty("organizationId", "organization-one");
    }
  });

  it("restricts reps to their assigned accounts, including the organization on assignment", () => {
    expect(accountEditScope(identity)).toEqual({
      organizationId: "organization-one",
      assignments: { some: { userId: "rep-one", organizationId: "organization-one" } },
    });
    expect(taskEditScope(identity)).toEqual({ organizationId: "organization-one", ownerId: "rep-one" });
  });

  it("allows managers and organization admins to manage team records but not foreign organizations", () => {
    for (const roleKey of ["MANAGER", "ORG_ADMIN"]) {
      expect(canEditTeamRecords(roleKey)).toBe(true);
      expect(accountEditScope({ ...identity, roleKey })).toEqual({ organizationId: "organization-one" });
      expect(taskEditScope({ ...identity, roleKey })).toEqual({ organizationId: "organization-one" });
    }
  });

  it("does not promote compliance or arbitrary roles to team editor", () => {
    for (const roleKey of ["COMPLIANCE_ADMIN", "REP", "", "PLATFORM_ADMIN"]) {
      expect(canEditTeamRecords(roleKey)).toBe(false);
      expect(accountEditScope({ ...identity, roleKey }).assignments).toEqual({
        some: { userId: "rep-one", organizationId: "organization-one" },
      });
    }
  });

  it("prevents another organization even with an identical representative ID", () => {
    expect(accountEditScope(identity)).not.toEqual(accountEditScope({ ...identity, organizationId: "organization-two" }));
  });
});
