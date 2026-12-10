import "server-only";
import { prisma } from "@/lib/db";
import { LOGIN_EVENT } from "@/lib/domain/platform-analytics";
import { classifySubscription } from "./customer-status";

export async function customerDirectory() {
  const memberships = await prisma.organizationMembership.findMany({
    where: { organization: { isDemo: false }, role: { key: { not: "PLATFORM_ADMIN" } }, user: { memberships: { none: { role: { key: "PLATFORM_ADMIN" } } } } },
    select: { id: true, organizationId: true, userId: true, role: { select: { key: true } }, user: { select: { name: true, email: true, createdAt: true } }, organization: { select: { name: true, subscription: { select: { plan: true, status: true, priceMonthlyCents: true, createdAt: true } } } } },
    orderBy: { user: { createdAt: "desc" } },
  });
  const latest = await prisma.auditLog.groupBy({ by: ["actorId", "organizationId"], where: { action: LOGIN_EVENT, actorId: { not: null }, organization: { isDemo: false } }, _max: { createdAt: true } });
  const byAccount = new Map(latest.map(l => [l.actorId + ":" + l.organizationId, l._max.createdAt]));
  return memberships.map(m => {
    const subscription = m.organization.subscription;
    return { id: m.id, organizationId: m.organizationId, name: m.user.name, username: m.user.email, organization: m.organization.name, role: m.role.key, signedUp: m.user.createdAt, lastLogin: byAccount.get(m.userId + ":" + m.organizationId) ?? null, tier: subscription?.plan ?? "Unknown", recordedStatus: subscription?.status ?? "None", billing: classifySubscription(subscription, new Date()), listedPrice: subscription?.priceMonthlyCents ?? null };
  });
}
