export const followUpKinds=["visit","lunch","intro","commitment"] as const;
export type FollowUpKind=typeof followUpKinds[number];
export function safeRecipient(value:string|null|undefined){
 const s=(value??"").trim();
 return /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/.test(s)&&!/[?&#%]/.test(s)&&s.length<=254?s:"";
}
export function followUpDraft(input:{kind:FollowUpKind;repName:string;hasRecordedVisit:boolean;hasCompletedLunch:boolean;openTasks:number;playbookTitle:string|null}){
 const kind=input.kind==="lunch"&&!input.hasCompletedLunch?"intro":input.kind==="visit"&&!input.hasRecordedVisit?"intro":input.kind==="commitment"&&!input.openTasks?"intro":input.kind;
 const content={
 visit:{subject:"Following up on our visit",opening:"Thank you for taking the time to connect with me during my recent visit.",next:"I wanted to check whether your team has any additional questions or needs any educational resources."},
 lunch:{subject:"Thank you for the educational lunch",opening:"Thank you for making time for our recent educational lunch.",next:"I would welcome any feedback or additional questions from your team."},
 intro:{subject:"Connecting with your practice",opening:"I wanted to introduce myself and learn more about how I can support your practice.",next:"Would there be a convenient time to discuss your team's educational resource needs and preferred communication process?"},
 commitment:{subject:"Following up on our outstanding items",opening:"I wanted to follow up on the outstanding items from our previous outreach.",next:"Please let me know if there are any updates or additional questions I should address."}
 }[kind];
 return {kind,subject:content.subject,body:"Hello,\n\n"+content.opening+"\n\n"+content.next+"\n\nThank you,\n"+input.repName.replace(/[\r\n]/g," ").slice(0,120),playbookTitle:input.playbookTitle,suggestTask:input.openTasks===0?"Review whether a follow-up task is needed.":"Review existing open tasks before creating a new one."};
}
