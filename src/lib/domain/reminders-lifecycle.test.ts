import { describe, expect, it } from "vitest";
import { reminderAction, type ReminderKind } from "./reminders";

const kinds: ReminderKind[] = ["SEVEN_DAY", "FORTY_EIGHT_HOUR", "TWENTY_FOUR_HOUR", "DELIVERY_DAY", "NONRESPONSE_24H"];

describe("lunch reminder lifecycle safety", () => {
  it("never sends for canceled, completed, awaiting approval, or change-requested lunches", () => {
    for (const status of ["CANCELED", "COMPLETED", "AWAITING_APPROVAL", "CHANGE_REQUESTED", "EXPIRED"]) {
      for (const kind of kinds) {
        expect(reminderAction({ kind, bookingStatus: status, confirmedAt: null })).toBe("skip");
      }
    }
  });

  it("allows appropriate reminders for active approved lunches", () => {
    for (const status of ["SCHEDULED", "CONFIRMED"]) {
      for (const kind of kinds) {
        expect(reminderAction({ kind, bookingStatus: status, confirmedAt: null })).toBe("send");
      }
    }
  });

  it("skips already satisfied confirmation and nonresponse requests", () => {
    const confirmedAt = new Date("2026-11-27T16:00:00Z");
    for (const status of ["SCHEDULED", "CONFIRMED"]) {
      expect(reminderAction({ kind: "FORTY_EIGHT_HOUR", bookingStatus: status, confirmedAt })).toBe("skip");
      expect(reminderAction({ kind: "NONRESPONSE_24H", bookingStatus: status, confirmedAt })).toBe("skip");
      expect(reminderAction({ kind: "DELIVERY_DAY", bookingStatus: status, confirmedAt })).toBe("send");
    }
  });
});

it("skips every pre-appointment reminder once the appointment starts, even if still scheduled",()=>{
 const startsAt=new Date("2026-11-29T18:00:00Z");
 for(const kind of kinds) for(const bookingStatus of ["SCHEDULED","CONFIRMED"]){
  expect(reminderAction({kind,bookingStatus,confirmedAt:null,startsAt,now:new Date("2026-11-30T01:10:00Z")})).toBe("skip");
  expect(reminderAction({kind,bookingStatus,confirmedAt:null,startsAt,now:startsAt})).toBe("skip");
  expect(reminderAction({kind,bookingStatus,confirmedAt:null,startsAt,now:new Date("2026-11-29T17:59:00Z")})).toBe("send");
 }
});
