import {expect,it} from "vitest";
import {BILLING_PLANS,seatQuantity,subscriptionSeatLimit,type StripeSubscription} from "./paid-access";
it("validates team quantities and keeps personal checkout single-seat",()=>{expect(seatQuantity("team_monthly","5")).toBe(5);for(const n of [1,101,2.5,null,"2e1"])expect(()=>seatQuantity("team_annual",n)).toThrow();expect(seatQuantity("monthly",99)).toBe(1);});
it("uses verified Stripe quantity for team capacity",()=>{const s={items:{data:[{price:{id:BILLING_PLANS.team_annual.price},quantity:8}]}} as StripeSubscription;expect(subscriptionSeatLimit(s)).toBe(8);s.items.data[0].quantity=1;expect(subscriptionSeatLimit(s)).toBe(0);});
