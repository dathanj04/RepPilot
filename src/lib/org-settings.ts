import { z } from "zod";
import { networkSchema } from "./domain/healthcare-networks";
import { workflowRuleSchema } from "./domain/workflow-automation";
import { kpiSchema } from "./domain/management-kpis";
import { playbookSchema } from "./domain/outreach-playbooks";

export const orgSettingsSchema = z.object({
  workdayStart: z.string().default("08:00"),
  workdayEnd: z.string().default("17:00"),
  visitMinutes: z.number().int().positive().default(20),
  recentVisitDays: z.number().int().positive().default(14),
  overdueVisitDays: z.number().int().positive().default(45),
  staleBriefingDays: z.number().int().positive().default(30),
  invitationExpiryHours: z.number().int().positive().default(48),
  allowedInvitationHours: z.array(z.union([z.literal(24), z.literal(48), z.literal(168)])).default([24, 48, 168]),
  aiEnabled: z.boolean().default(true),
  monthlyAiLimit: z.number().int().nonnegative().default(200),
  healthcareNetworks: z.array(networkSchema).max(100).catch([]).default([]),
  workflowRules: z.array(workflowRuleSchema).max(100).catch([]).default([]),
  managementKpis: z.array(kpiSchema).max(200).catch([]).default([]),
  outreachPlaybooks: z.array(playbookSchema).max(50).catch([]).default([]),
  previewCapabilities: z.array(z.string()).default([]),
});

export type OrgSettings = z.infer<typeof orgSettingsSchema>;

export function parseOrgSettings(value: unknown): OrgSettings {
  const parsed = orgSettingsSchema.safeParse(value ?? {});
  if (parsed.success) return parsed.data;
  return orgSettingsSchema.parse({});
}

export const brandingSchema = z.object({
  displayName: z.string().default("RepPilot AI"),
  emailFromName: z.string().default("RepPilot AI"),
});

export function parseBranding(value: unknown) {
  const parsed = brandingSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : brandingSchema.parse({});
}
