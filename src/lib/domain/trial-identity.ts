import { createHmac } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { newTrial } from "./trial";
type Trial = ReturnType<typeof newTrial>;
export function trialEmailDigest(email:string, key=process.env.TRIAL_IDENTITY_SECRET || (process.env.NODE_ENV==="test"?"test-only-trial-identity-secret-not-production":"")){
 if(key.length<32) throw new Error("TRIAL_IDENTITY_SECRET must be configured");
 return createHmac("sha256",key).update(email.trim().toLowerCase()).digest("hex");
}
export async function preserveTrial(tx:Prisma.TransactionClient,email:string,trial:Trial){
 const digest=trialEmailDigest(email);
 await tx.$executeRaw`INSERT INTO "TrialIdentity" ("emailDigest","trialStartedAt","trialEndsAt") VALUES (${digest},${trial.trialStartedAt},${trial.trialEndsAt}) ON CONFLICT ("emailDigest") DO UPDATE SET "trialStartedAt"=LEAST("TrialIdentity"."trialStartedAt",EXCLUDED."trialStartedAt"),"trialEndsAt"=LEAST("TrialIdentity"."trialEndsAt",EXCLUDED."trialEndsAt")`;
}
export async function claimTrial(tx:Prisma.TransactionClient,email:string,now=new Date()){
 const digest=trialEmailDigest(email);
 const trial=newTrial(now);
 await tx.$executeRaw`INSERT INTO "TrialIdentity" ("emailDigest","trialStartedAt","trialEndsAt") VALUES (${digest},${trial.trialStartedAt},${trial.trialEndsAt}) ON CONFLICT ("emailDigest") DO NOTHING`;
 const stored=await tx.trialIdentity.findUniqueOrThrow({where:{emailDigest:digest}});
 return {trialStartedAt:stored.trialStartedAt,trialEndsAt:stored.trialEndsAt};
}
