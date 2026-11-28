import {describe,it,expect} from "vitest";
import {lunchAnalytics} from "./lunch-analytics";
const now=new Date("2026-11-20T12:00:00Z"),start=new Date("2026-11-01"),end=new Date("2026-12-01");
const booking={id:"1",representativeId:"rep",accountId:"office",status:"COMPLETED",slotStartsAt:new Date("2026-11-10T12:00:00Z"),slotEndsAt:new Date("2026-11-10T13:00:00Z"),confirmedAttendees:5,spending:[{kind:"recorded",amountCents:12000,attendeeCount:5},{kind:"commitment",amountCents:15000,attendeeCount:5}],tasks:[{status:"OPEN",dueDate:new Date("2026-11-15"),completedAt:null}]};
describe("lunch analytics",()=>{
 it("counts recorded costs only and linked overdue tasks",()=>{const m=lunchAnalytics([booking],now,start,end).summary;expect(m.completed).toBe(1);expect(m.totalRecordedCents).toBe(12000);expect(m.averageRecordedCostCents).toBe(12000);expect(m.overdueFollowUps).toBe(1);expect(m.confirmedHeadcount).toBe(5);});
 it("excludes period-end bookings and separates future and canceled events",()=>{const m=lunchAnalytics([booking,{...booking,id:"2",status:"CANCELED"},{...booking,id:"3",status:"SCHEDULED",slotStartsAt:new Date("2026-11-25"),slotEndsAt:new Date("2026-11-25T13:00:00Z")},{...booking,id:"4",slotStartsAt:end}],now,start,end).summary;expect(m.bookings).toBe(3);expect(m.completed).toBe(1);expect(m.upcoming).toBe(1);expect(m.canceled).toBe(1);});
 it("does not treat missing cost or headcount as recorded zero",()=>{const m=lunchAnalytics([{...booking,spending:[],confirmedAttendees:null}],now,start,end).summary;expect(m.averageRecordedCostCents).toBeNull();expect(m.confirmedHeadcountEvents).toBe(0);});
 it("deduplicates reached practices at organization level",()=>{const r=lunchAnalytics([booking,{...booking,id:"2",representativeId:"rep2"}],now,start,end);expect(r.summary.uniquePractices).toBe(1);expect(r.representatives).toHaveLength(2);});
});
