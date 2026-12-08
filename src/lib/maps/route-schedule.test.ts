import { describe, expect, it } from "vitest";
import { buildRouteSchedule, formatScheduleTime } from "./route-schedule";

const base = {
  stops: [{ accountId: "a" }, { accountId: "b" }],
  legs: [{ durationSeconds: 600 }, { durationSeconds: 1200 }],
  hasOrigin: true,
  start: "08:00",
  end: "17:00",
  defaultMinutes: 15,
  visitMinutes: {},
};

describe("route scheduling", () => {
  it("uses drive legs and visit durations", () => {
    const schedule = buildRouteSchedule(base);
    expect(schedule?.visits).toEqual([
      { accountId: "a", arrival: 490, departure: 505 },
      { accountId: "b", arrival: 525, departure: 540 },
    ]);
    expect(schedule?.overrun).toBe(0);
  });
  it("supports individual visit durations and flags overtime", () => {
    const schedule = buildRouteSchedule({ ...base, end: "09:00", visitMinutes: { a: 60 } });
    expect(schedule?.finish).toBe(585);
    expect(schedule?.overrun).toBe(45);
  });
  it("starts at the first practice when origin is absent", () => {
    const schedule = buildRouteSchedule({ ...base, hasOrigin: false, legs: [{ durationSeconds: 1200 }] });
    expect(schedule?.visits[0]?.arrival).toBe(480);
    expect(schedule?.finish).toBe(530);
  });
  it("rejects mismatched legs and invalid working hours", () => {
    expect(buildRouteSchedule({ ...base, legs: [] })).toBeNull();
    expect(buildRouteSchedule({ ...base, end: "07:00" })).toBeNull();
  });
  it("includes the return leg in the final workday estimate", () => {
    const schedule = buildRouteSchedule({ ...base, hasDestination: true, legs: [...base.legs, { durationSeconds: 1800 }] });
    expect(schedule?.visits[1]?.departure).toBe(540);
    expect(schedule?.finish).toBe(570);
  });
  it("labels next-day times", () => {
    expect(formatScheduleTime(1445)).toBe("12:05 AM (+1 day)");
  });
});
