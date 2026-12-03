import {isPaidSubscription,isTeamPlan,planKeyForPriceId,seatQuantity,subscriptionSeatLimit,type StripeSubscription} from "./domain/paid-access";
export function seatIncreaseParams(s:StripeSubscription,customer:string,org:string,key:string,expected:number,requested:unknown){
 if(!isPaidSubscription(s,customer,org)||s.pending_update||s.schedule||s.cancel_at_period_end||s.collection_method!=="charge_automatically")throw Error("This subscription cannot be updated automatically. Contact support.");
 const item=s.items.data[0],actualKey=planKeyForPriceId(item.price.id),current=subscriptionSeatLimit(s);
 if(!isTeamPlan(actualKey)||actualKey!==key||expected!==current||!item.id)throw Error("Subscription changed. Refresh before confirming.");
 const quantity=seatQuantity(key,requested);
 if(quantity<=current)throw Error("Choose a higher seat quantity.");
 return {quantity,params:new URLSearchParams({"items[0][id]":item.id,"items[0][quantity]":String(quantity),payment_behavior:"pending_if_incomplete",proration_behavior:"always_invoice","expand[]":"latest_invoice"})};
}
