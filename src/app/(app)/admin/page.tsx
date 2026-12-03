import Link from "next/link";
import {updateTeamMemberAction} from "@/lib/team-actions";
import {getTeamSeatLimit} from "@/lib/stripe";
import { OrganizationSettingsForm } from "@/components/settings-form";
import { hasBusinessCompliance } from "@/lib/compliance-access";
import { COMPLIANCE_UPGRADE } from "@/lib/domain/compliance-access";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { requireBusinessUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canManageOrg, canReviewCompliance } from "@/lib/permissions";
import { createMemberAction, createTerritoryAction } from "@/lib/actions";
import { saveCrmMatchAction, syncReferralAction } from "@/lib/visits/actions";
import { parseOrgSettings, parseBranding } from "@/lib/org-settings";
import { formatWhen } from "@/lib/format";

export const instant = false;
export const metadata = { title: "Admin" };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  await connection();
  const { notice } = await searchParams;
  const user = await requireBusinessUser();
  const complianceEnabled = await hasBusinessCompliance(user);
  if (!canManageOrg(user.roleKey) && !canReviewCompliance(user.roleKey)) notFound();
  const [org, members, territories, policy, audits, calendars, crms, accounts] = await Promise.all([
    prisma.organization.findUniqueOrThrow({ where: { id: user.organizationId } }),
    prisma.organizationMembership.findMany({
      where: { organizationId: user.organizationId },
      include: { user: true, role: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.territory.findMany({ where: { organizationId: user.organizationId }, orderBy: { name: "asc" } }),
    prisma.mealPolicy.findFirst({ where: { organizationId: user.organizationId, active: true } }),
    prisma.auditLog.findMany({ where: { organizationId: user.organizationId }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.calendarConnection.findMany({ where: { organizationId: user.organizationId } }),
    prisma.externalCRMConnection.findMany({ where: { organizationId: user.organizationId } }),
    prisma.account.findMany({ where: { organizationId: user.organizationId }, orderBy: { name: "asc" }, take: 40 }),
  ]);
  const sub=await prisma.subscription.findUnique({where:{organizationId:user.organizationId}});
  const seatLimit=await getTeamSeatLimit(sub?.stripeCustomerId,user.organizationId);
  const activeSeats=members.filter(m=>!m.user.disabledAt).length;
  const settings = parseOrgSettings(org.settings);
  const integrations = [
    ["Map display", Boolean(process.env.NEXT_PUBLIC_TOMTOM_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY), "OpenStreetMap is the fallback."],
    ["Driving routes", Boolean(process.env.NEXT_PUBLIC_TOMTOM_API_KEY || process.env.GOOGLE_MAPS_API_KEY), "Route suggestions stay straight-line without it."],
    ["Generative AI", Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY), "Briefs retain verified deterministic facts when the provider is unavailable. Check-ins use a local parser."],
    ["Email", Boolean(process.env.RESEND_API_KEY), "Messages are logged as demo deliveries without it."],
    ["Google Calendar", Boolean(process.env.GOOGLE_CLIENT_ID), `${calendars.filter((item) => item.provider === "google" && item.status === "connected").length} connected.`],
    ["Microsoft 365", Boolean(process.env.MICROSOFT_CLIENT_ID), "Not connected until OAuth is configured and tested."],
    ["Salesforce", crms.some((item) => item.provider === "salesforce" && item.status === "connected"), "Not a live referral query. Sync does not write a count."],
    ["HubSpot", crms.some((item) => item.provider === "hubspot" && item.status === "connected"), "Not a live referral query. Sync does not write a count."],
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-5">
      <h1 className="text-2xl font-semibold">Organization</h1>
      <Link href="/admin/integrations" className="inline-flex rounded-xl bg-[#10263E] px-4 py-2 text-sm text-white">CRM integration hub</Link>
      {notice ? <p className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">{notice}</p> : null}
      {canManageOrg(user.roleKey) ? (
        <OrganizationSettingsForm>
          <label className="text-sm">Company name<input name="name" defaultValue={org.name} className="mt-1 h-11 w-full rounded-xl border px-3" /></label>
          <label className="text-sm">Email display name<input name="emailFromName" defaultValue={parseBranding(org.branding).emailFromName} className="mt-1 h-11 w-full rounded-xl border px-3" /></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm">Workday start<input name="workdayStart" defaultValue={settings.workdayStart} className="mt-1 h-11 w-full rounded-xl border px-3" /></label>
            <label className="text-sm">Workday end<input name="workdayEnd" defaultValue={settings.workdayEnd} className="mt-1 h-11 w-full rounded-xl border px-3" /></label>
            <label className="text-sm">Recent visit days<input name="recentVisitDays" type="number" defaultValue={settings.recentVisitDays} className="mt-1 h-11 w-full rounded-xl border px-3" /></label>
            <label className="text-sm">Overdue visit days<input name="overdueVisitDays" type="number" defaultValue={settings.overdueVisitDays} className="mt-1 h-11 w-full rounded-xl border px-3" /></label>
            <label className="text-sm">Lunch invitation hours<input name="invitationExpiryHours" type="number" defaultValue={settings.invitationExpiryHours} className="mt-1 h-11 w-full rounded-xl border px-3" /></label>
            <label className="text-sm">Internal cap ($ / person)<input disabled={!complianceEnabled} title={!complianceEnabled ? COMPLIANCE_UPGRADE : undefined} name="cap" type="number" min="0" step="0.01" defaultValue={policy ? policy.perPersonCapCents / 100 : 25} className="mt-1 h-11 w-full rounded-xl border px-3" /></label>
          </div>
          <fieldset className="text-sm">
            <legend className="font-medium">Meeting invitation lifetimes</legend>
            <p className="text-xs text-[#66758B]">Representatives can only issue a lifetime checked here. The default choice on the form is 24 hours.</p>
            {[24, 48, 168].map((hours) => (
              <label key={hours} className="mt-1 flex items-center gap-2">
                <input type="checkbox" name={`allow${hours}`} defaultChecked={settings.allowedInvitationHours.includes(hours as 24 | 48 | 168)} />
                {hours === 168 ? "7 days" : `${hours} hours`}
              </label>
            ))}
          </fieldset>
          <label className="text-sm"><input type="checkbox" name="aiEnabled" defaultChecked={settings.aiEnabled} className="mr-2" />AI features available</label>
          {!policy ? <label className="text-sm"><input disabled={!complianceEnabled} title={!complianceEnabled ? COMPLIANCE_UPGRADE : undefined} type="checkbox" name="createPolicy" className="mr-2" />Create an internal meal policy</label> : <p className="text-xs text-[#66758B]">{policy.name} {policy.version} is active. The cap is an internal company figure, not a federal meal allowance. Entertainment and referral-linked meals stay prohibited.</p>}
        </OrganizationSettingsForm>
      ) : (
        <p className="text-sm">Compliance review can see settings. Only an organization administrator can change them.</p>
      )}
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Team members</h2><p className="text-xs text-slate-500">Deactivation frees an occupied seat and preserves company records. It does not reduce the billed seat quantity.</p><p className="mt-2 text-sm">{seatLimit===null?"A paid Team subscription is required to add members.":activeSeats+" of "+seatLimit+" purchased seats occupied."} <Link href="/billing" className="underline">Subscriptions</Link></p>
        <ul className="mt-2 space-y-1 text-sm">
          {members.map(member=><li key={member.id} className="rounded-xl border p-3"><p className="font-medium">{member.user.name} · {member.role.name}</p><p className="text-xs text-slate-500">{member.user.email} · {member.user.disabledAt?"Inactive":"Active"}</p>{canManageOrg(user.roleKey)&&member.userId!==user.id&&member.role.key!=="PLATFORM_ADMIN"?<form action={updateTeamMemberAction} className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="memberId" value={member.id}/><select name="role" defaultValue={member.role.key} className="min-h-11 rounded-lg border px-2"><option value="REP">Representative</option><option value="MANAGER">Sales manager</option><option value="COMPLIANCE_ADMIN">Compliance administrator</option><option value="ORG_ADMIN">Administrator</option></select><button name="operation" value="role" className="min-h-11 rounded-lg border px-3">Save role</button><button name="operation" value={member.user.disabledAt?"restore":"disable"} className="min-h-11 rounded-lg border px-3" disabled={Boolean(member.user.disabledAt)&&(seatLimit===null||activeSeats>=seatLimit)}>{member.user.disabledAt?"Restore access":"Deactivate"}</button></form>:null}</li>)}
        </ul>
        {canManageOrg(user.roleKey) ? (
          <form action={createMemberAction} className="mt-3 grid gap-2">
            <input name="name" placeholder="Name" className="h-11 rounded-xl border px-3" required />
            <input name="email" type="email" placeholder="Email" className="h-11 rounded-xl border px-3" required />
            <input name="password" type="password" placeholder="Temporary password" className="h-11 rounded-xl border px-3" required />
            <select name="role" className="h-11 rounded-xl border px-3">
              <option value="REP">Representative</option>
              <option value="MANAGER">Manager</option>
              <option value="COMPLIANCE_ADMIN">Compliance administrator</option>
              <option value="ORG_ADMIN">Organization administrator</option>
            </select>
            <button disabled={seatLimit===null||activeSeats>=seatLimit} className="h-11 rounded-xl bg-[#10263E] text-sm text-white disabled:opacity-40" type="submit">Add person</button>
          </form>
        ) : null}
      </section>
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Territories</h2>
        <ul className="mt-2 text-sm">{territories.map((territory) => <li key={territory.id}>{territory.name}</li>)}</ul>
        {territories.length === 0 ? <p className="text-sm text-[#66758B]">No territory yet.</p> : null}
        {canManageOrg(user.roleKey) ? (
          <form action={createTerritoryAction} className="mt-3 flex gap-2">
            <input name="name" placeholder="Territory name" className="h-11 flex-1 rounded-xl border px-3" required />
            <button className="h-11 rounded-xl bg-[#10263E] px-3 text-sm text-white" type="submit">Add</button>
          </form>
        ) : null}
      </section>
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Integrations</h2>
        {canManageOrg(user.roleKey)?<Link href="/admin/hubspot" className="mt-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm text-white">Manage HubSpot connection</Link>:null}
        {canManageOrg(user.roleKey)?<Link href="/admin/salesforce" className="mt-2 ml-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm text-white">Manage Salesforce connection</Link>:null}
        <ul className="mt-2 space-y-2 text-sm">
          {integrations.map(([name, live, detail]) => (
            <li key={String(name)}>
              <span className="font-medium">{name}</span> · {live ? "Configured" : "Not configured"}
              <span className="block text-xs text-[#66758B]">{detail}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-[#66758B]">Manage company billing and Team seats in Subscriptions.</p>
        {notice ? <p className="mt-2 text-sm">{notice}</p> : null}
        <form action={saveCrmMatchAction} className="mt-3 grid gap-2">
          <p className="text-sm font-medium">Review a CRM organization mapping</p>
          <select name="connectionId" className="h-11 rounded-xl border px-3 text-sm" required>
            <option value="">CRM connection</option>
            {crms.map((item) => <option key={item.id} value={item.id}>{item.provider} · {item.status}</option>)}
          </select>
          <select name="accountId" className="h-11 rounded-xl border px-3 text-sm">
            <option value="">No practice yet</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
          </select>
          <input name="externalOrganizationId" required placeholder="CRM organization id" className="h-11 rounded-xl border px-3 text-sm" />
          <select name="status" className="h-11 rounded-xl border px-3 text-sm">
            <option value="ambiguous">Ambiguous — hold for review</option>
            <option value="approved">Approved mapping</option>
            <option value="rejected">Rejected</option>
          </select>
          <button className="h-11 rounded-xl bg-[#10263E] text-sm text-white" type="submit">Save mapping</button>
        </form>
        <form action={syncReferralAction} className="mt-3 grid gap-2">
          <p className="text-sm font-medium">Try a referral sync</p>
          <select name="accountId" className="h-11 rounded-xl border px-3 text-sm" required>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
          </select>
          <select name="provider" className="h-11 rounded-xl border px-3 text-sm">
            <option value="salesforce">Salesforce</option>
            <option value="hubspot">HubSpot</option>
          </select>
          <button className="h-11 rounded-xl bg-white text-sm ring-1 ring-slate-200" type="submit">Sync</button>
          <p className="text-xs text-[#66758B]">Without a connected credential and a live query, this records unavailable or failed and stores no referral count.</p>
        </form>
      </section>
      <section>
        <h2 className="text-sm font-semibold">Recent audit</h2>
        <ul className="mt-2 space-y-1 text-xs">
          {audits.map((entry) => <li key={entry.id}>{formatWhen(entry.createdAt, user.timezone)} · {entry.action}</li>)}
        </ul>
      </section>
    </div>
  );
}
