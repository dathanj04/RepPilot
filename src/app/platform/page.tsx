import Link from "next/link";
import { connection } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { customerDirectory } from "@/lib/platform/customer-directory";
import { LOGIN_EVENT, loginWindows } from "@/lib/domain/platform-analytics";
import { logoutAction } from "@/lib/actions";
import { formatCents } from "@/lib/domain/spending";
import { integrationStatus } from "@/lib/integrations/status";
import { DELETION_OPERATOR_EMAIL } from "@/lib/legal";

export const instant = false;
export const metadata = { title: "Platform" };

export default async function PlatformPage() {
  await connection();
  const user = await requirePlatformAdmin();
  const organizations = await prisma.organization.findMany({
    include: { subscription: true, memberships: { include: { role: true } } },
    orderBy: { name: "asc" },
  });

  const windows = loginWindows(new Date());
  const customerMembership = { organization: { isDemo: false }, role: { key: { not: "PLATFORM_ADMIN" } } };
  const customerUser = { memberships: { some: customerMembership, none: { role: { key: "PLATFORM_ADMIN" } } } };
  const loginWhere = { action: LOGIN_EVENT, organization: { isDemo: false }, actor: { is: customerUser } };
  const [registered, logins, today, week, month, recentUsers, recentLogins] = await Promise.all([
    prisma.user.count({ where: customerUser }),
    prisma.auditLog.count({ where: loginWhere }),
    prisma.auditLog.groupBy({ by: ["actorId"], where: { ...loginWhere, createdAt: { gte: windows.today } } }),
    prisma.auditLog.groupBy({ by: ["actorId"], where: { ...loginWhere, createdAt: { gte: windows.week } } }),
    prisma.auditLog.groupBy({ by: ["actorId"], where: { ...loginWhere, createdAt: { gte: windows.month } } }),
    prisma.user.findMany({ where: customerUser, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, name: true, email: true, createdAt: true } }),
    prisma.auditLog.findMany({ where: loginWhere, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, createdAt: true, actor: { select: { name: true, email: true } } } }),
  ]);
  const customerOrgs = organizations.filter(o => !o.isDemo && o.memberships.some(m => m.role.key !== "PLATFORM_ADMIN"));
  const directory = await customerDirectory();
  const billingOrgs = [...new Map(directory.map(row => [row.organizationId, row])).values()];
  const metrics = [
    ["Registered customer users", registered],
    ["Customer organizations", customerOrgs.length],
    ["Unique users signed in today (UTC)", today.length],
    ["Unique users signed in, last 7 days", week.length],
    ["Unique users signed in, last 30 days", month.length],
    ["Recorded successful sign-ins", logins],
  ] as const;
  return (
    <main className="mx-auto min-h-dvh max-w-6xl px-4 py-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-[#10263E]">RepPilot platform</p>
          <h1 className="text-2xl font-semibold">{user.name}</h1>
          <Link href="/platform/deletion-requests" className="inline-flex min-h-11 items-center rounded-xl border bg-white px-4 text-sm font-medium">Account deletion requests</Link>
        </div>
        <form action={logoutAction}>
          <button className="text-sm underline" type="submit">Sign out</button>
        </form>
      </div>
      <p className="mt-3 text-sm text-[#66758B]">
        This surface lists organizations and plan labels. It does not open representative notes, clinic links, or office records. Account-deletion cleanup is assigned to {DELETION_OPERATOR_EMAIL}.
      </p>
      <section className="mt-6">
        <h2 className="text-xl font-semibold">Customer growth and sign-ins</h2>
        <p className="mt-1 text-sm text-slate-600">Excludes demo organizations and platform administrator accounts. Sign-in metrics start when tracking is deployed; earlier sign-ins are not reconstructed. These counts do not measure anonymous website visits or ongoing session activity.</p>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
          {metrics.map(([label, value]) => <div key={label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200"><p className="text-sm text-slate-600">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{value}</p></div>)}
        </div>
      </section>
      <section className="mt-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">Customer subscriptions</h2><div className="flex flex-wrap gap-2"><Link href="/platform/customers" className="rounded-xl bg-[#10263E] px-4 py-3 text-sm font-semibold text-white">View all customer accounts</Link><Link href="/platform/customers/export" prefetch={false} download className="rounded-xl border bg-white px-4 py-3 text-sm font-semibold">Export to Excel (CSV)</Link></div></div><p className="mt-2 text-sm text-slate-600">Counts are per customer organization. Trial estimates use the recorded trial creation date and nominal 14-day duration. Payment verification is unavailable in this billing version.</p><div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{[["Recorded active trials",billingOrgs.filter(r=>r.billing==="Trial recorded").length],["Verified paying customers","Unavailable"],["Recorded expired trials",billingOrgs.filter(r=>r.billing==="Trial expired recorded").length],["Billing unverified",billingOrgs.filter(r=>r.billing==="Billing unverified").length]].map(([label,value])=><div key={label} className="rounded-xl bg-white p-4 ring-1 ring-slate-200"><p className="text-sm text-slate-600">{label}</p><p className="mt-2 text-xl font-semibold">{value}</p></div>)}</div></section>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200"><h2 className="font-semibold">Recent registrations</h2>
          {recentUsers.length === 0 ? <p className="mt-3 text-sm text-slate-600">No customer registrations found.</p> : <ul className="divide-y divide-slate-100">{recentUsers.map(u => <li key={u.id} className="py-3 text-sm"><p className="font-medium">{u.name}</p><p className="break-all text-slate-600">{u.email}</p><time className="text-xs text-slate-500" dateTime={u.createdAt.toISOString()}>{u.createdAt.toISOString().slice(0, 10)}</time></li>)}</ul>}
        </section>
        <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200"><h2 className="font-semibold">Recent successful sign-ins</h2>
          {recentLogins.length === 0 ? <p className="mt-3 text-sm text-slate-600">No sign-ins recorded since tracking began.</p> : <ul className="divide-y divide-slate-100">{recentLogins.map(l => <li key={l.id} className="py-3 text-sm"><p className="font-medium">{l.actor?.name}</p><p className="break-all text-slate-600">{l.actor?.email}</p><time className="text-xs text-slate-500" dateTime={l.createdAt.toISOString()}>{l.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC</time></li>)}</ul>}
        </section>
      </div>
      <IntegrationStatus />
      <ul className="mt-4 space-y-2">
        {organizations.map((organization) => (
          <li key={organization.id} className="rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">
            <p className="font-medium">{organization.name}</p>
            <p className="text-[#66758B]">
              {organization.memberships.length} people ·               {organization.subscription?.plan ?? "no plan"} · {organization.subscription?.status ?? "none"}
              {organization.subscription?.priceMonthlyCents != null ? ` · ${formatCents(organization.subscription.priceMonthlyCents)} listed / month` : ""}
            </p>
            <p className="text-xs">{organization.isDemo ? "Demonstration data" : "Customer organization"} · billing is not connected</p>
          </li>
        ))}
      </ul>
    </main>
  );
}

function IntegrationStatus() {
  const status = integrationStatus();
  const rows = [
    ["Google Calendar", status.googleCalendar],
    ["Microsoft 365", status.microsoftCalendar],
    ["Email delivery", status.email],
    ["Map search and drive time", status.mapsServer],
    ["Google map tiles", status.mapsBrowser],
    ["Briefing polish", status.gemini],
    ["CRM referral sync", status.crm],
    ["Card billing", status.billing],
  ] as const;
  return <section className="mt-6 rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">
    <h2 className="font-medium">Launch connections</h2>
    <p className="mt-1 text-[#66758B]">Configured means the secret is present. It does not mean a live provider call succeeded. CRM sync and card billing are not part of this version.</p>
    <ul className="mt-3 space-y-1">
      {rows.map(([label, on]) => <li key={label}>{label}: {on ? "configured" : "not connected"}</li>)}
    </ul>
  </section>;
}
