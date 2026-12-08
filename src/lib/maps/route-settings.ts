import { z } from "zod";

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const routeSettingsSchema = z.object({
  workStart: clock,
  workEnd: clock,
  defaultMinutes: z.number().int().min(1).max(240),
  visitMinutes: z.record(z.string(), z.number().int().min(1).max(240)),
  startMode: z.enum(["current", "address", "first"]),
  finishMode: z.enum(["last", "return", "address"]),
  startAddress: z.string().trim().max(250),
  finishAddress: z.string().trim().max(250),
}).refine(value => value.workEnd > value.workStart, { message: "Finish time must follow start time." })
  .refine(value => value.startMode !== "address" || value.startAddress.length >= 8, { message: "Enter a starting address." })
  .refine(value => value.finishMode !== "address" || value.finishAddress.length >= 8, { message: "Enter an ending address." });

export type RouteSettings = z.infer<typeof routeSettingsSchema>;
export function parseRouteSettings(value: unknown): RouteSettings | null {
  const parsed = routeSettingsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
