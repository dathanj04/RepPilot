export type BillingCategory = "Trial recorded" | "Trial expired recorded" | "Billing unverified" | "Inactive recorded";
export function classifySubscription(subscription: { status: string; createdAt: Date } | null, now: Date): BillingCategory {
  const status = subscription?.status.trim().toLowerCase();
  if ((status === "trialing" || status === "trial") && subscription) return now.getTime() < subscription.createdAt.getTime() + 14 * 86400000 ? "Trial recorded" : "Trial expired recorded";
  if (status === "trial_expired" || status === "expired") return "Trial expired recorded";
  if (status === "canceled" || status === "cancelled" || status === "unpaid" || status === "past_due") return "Inactive recorded";
  return "Billing unverified";
}
export function csvCell(value: string | number | null) {
  let text = String(value ?? "");
  if (/^[\s\u0000-\u001f]*[=+@-]/u.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
