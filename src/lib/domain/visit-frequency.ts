export function parseVisitFrequency(value: FormDataEntryValue | null): number | null | undefined {
  if (value === null) return undefined;
  if (typeof value !== "string") throw new Error("Enter a whole number of days from 1 to 365.");
  const raw = value.trim();
  if (!raw) return null;
  const days = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isInteger(days) || days < 1 || days > 365) throw new Error("Enter a whole number of days from 1 to 365.");
  return days;
}
export function effectiveVisitFrequency(override: number | null | undefined, fallback: number): number {
  return typeof override === "number" && Number.isInteger(override) && override >= 1 && override <= 365 ? override : Math.max(1, fallback);
}
