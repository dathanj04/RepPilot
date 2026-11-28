import Link from "next/link";
import { territoryIntelligence } from "@/lib/domain/territory-intelligence";
import { parseOrgSettings } from "@/lib/org-settings";
import { hasBusinessCompliance } from "@/lib/compliance-access";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { requireBusinessUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canReviewCompliance, canViewTeam } from "@/lib/permissions";
import { decideCateringAction, reviewExceptionAction } from "@/lib/actions";
import { formatCents, summarizeSpending } from "@/lib/domain/spending";
import { formatWhen } from "@/lib/format";
import { EXCEPTION_LIMIT } from "@/lib/domain/policy";

export const instant = false;
export const metadata = { title: "Team" };

export default async function ManagerPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  await connection();
  const { notice } = await searchParams;
  const user = await requireBusinessUser();
  const complianceEnabled = await hasBusinessCompliance(user);
  if (!canViewTeam(user.roleKey)) notFound();
  const now = new Date();
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [members, accounts, visits, tasks, lunches, spending, cateringRequests, exceptions, territories] = await Promise.all([
    prisma.organizationMembership.findMany({
      where: { organizationId: user.organizationId },
      include: { user: true, role: true },
    }),
    prisma.account.count({ where: { organizationId: user.organizationId, status: "ACTIVE" } }),
    prisma.accountInteraction.findMany({
      where: { organizationId: user.organizationId, occurredAt: { gte: month } },
      select: { userId: true },
    }),
    prisma.followUpTask.count({ where: { organizationId: user.organizationId, status: "OPEN" } }),
    prisma.lunchBooking.findMany({
      where: { organizationId: user.organizationId, status: { notIn: ["CANCELED", "COMPLETED"] }, slotStartsAt: { gte: now } },
      include: { account: true, representative: true },
      orderBy: { slotStartsAt: "asc" },
    }),
    prisma.officeSpendingEntry.findMany({ where: { organizationId: user.organizationId } }),
    prisma.cateringOrder.findMany({
      where: { organizationId: user.organizationId, approvalStatus: "PENDING" },
      include: { account: true, booking: { include: { representative: true } } },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
    prisma.policyExceptionRequest.findMany({
      where: { organizationId: user.organizationId },
      include: { requestedBy: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.territory.findMany({
      where: { organizationId: user.organizationId },
      include: { assignments: { include: { user: true } }, accounts: { select: { id: true } } },
    }),
  ]);
  const [coverageAccounts, coverageVisits, coverageTasks, org] = await Promise.all([
    prisma.account.findMany({where:{organizationId:user.organizationId,status:"ACTIVE"},select:{id:true,name:true,territoryId:true,lastVisitAt:true,visitFrequencyDays:true,assignments:{where:{organizationId:user.organizationId},select:{userId:true}}}}),
    prisma.accountInteraction.findMany({where:{organizationId:user.organizationId,occurredAt:{gte:month,lte:now}},select:{accountId:true,userId:true,type:true,outcome:true,occurredAt:true}}),
    prisma.followUpTask.findMany({where:{organizationId:user.organizationId,OR:[{status:"OPEN"},{status:"DONE",completedAt:{gte:month,lte:now}},{status:"DONE",dueDate:{gte:month,lte:now}}]},select:{ownerId:true,status:true,dueDate:true,completedAt:true}}),
    prisma.organization.findUniqueOrThrow({where:{id:user.organizationId}}),
  ]);
  const intelligence=territoryIntelligence({accounts:coverageAccounts,interactions:coverageVisits,tasks:coverageTasks,members:members.map(m=>({id:m.userId,name:m.user.name})),territories,now,monthStart:month,defaultDays:parseOrgSettings(org.settings).staleBriefingDays});
  const percent=(value:number|null)=>value===null?"—":value+"%";
  const summary = summarizeSpending(
    spending.map((row) => ({
      kind: row.kind === "recorded" ? "recorded" : "commitment",
      amountCents: row.amountCents,
      occurredOn: row.occurredOn,
      bookingId: row.bookingId,
    })),
    now.getUTCFullYear(),
  );
  const visitsByUser = new Map<string, number>();
  for (const visit of visits) {
    visitsByUser.set(visit.userId, (visitsByUser.get(visit.userId) ?? 0) + 1);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-5">
      <h1 className="text-2xl font-semibold">Team</h1>
      {notice ? <p className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">{notice}</p> : null}
      <p className="text-sm text-[#66758B]">Coverage and workload for {user.organizationName}. Verified CRM counts stay on the theme report and are not attributed to a campaign.</p>
      <Link href="/manager/themes" className="inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-semibold text-white">Monthly outreach themes</Link>
      <Link href="/manager/lunch-analytics" className="ml-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-semibold text-white">Lunch &amp; Learn analytics</Link>
      <Link href="/manager/playbooks" className="ml-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-semibold text-white">Outreach playbooks</Link>
      <Link href="/manager/kpis" className="ml-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-semibold text-white">Management KPIs</Link>
      <Link href="/manager/executive" className="ml-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-semibold text-white">Executive intelligence</Link>
      <Link href="/manager/markets" className="ml-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-semibold text-white">Market intelligence</Link>
      <Link href="/manager/forecast" className="ml-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-semibold text-white">Activity forecasting</Link>
      <Link href="/manager/copilot" className="ml-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-semibold text-white">Management Copilot</Link>
      <Link href="/manager/workflows" className="ml-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-semibold text-white">Workflow automation</Link>
      <Link href="/manager/networks" className="ml-2 inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-semibold text-white">Healthcare networks</Link>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Active offices" value={String(accounts)} />
        <Stat label="Open follow-ups" value={String(tasks)} />
        <Stat label="Recorded spending" value={formatCents(summary.recordedYearToDateCents)} />
        <Stat label="Commitments" value={formatCents(summary.upcomingCommitmentCents)} />
      </div>
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Territory intelligence</h2>
        <p className="mt-1 text-xs text-slate-500">Coverage means active accounts visited within their configured interval. Monthly activity uses the UTC calendar month. Follow-up completion includes tasks due this month through today.</p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label={`Coverage · ${intelligence.covered}/${intelligence.total} offices`} value={percent(intelligence.coverage)} />
          <Stat label="Due for visit review" value={String(intelligence.due)} />
          <Stat label="Unassigned offices" value={String(intelligence.unassigned)} />
          <Stat label="Recorded physical visits" value={String(intelligence.visits)} />
          <Stat label="Overdue follow-ups" value={String(intelligence.overdue)} />
          <Stat label={`Completion · ${intelligence.dueCount} tasks due`} value={percent(intelligence.completionRate)} />
        </div>
        <h3 className="mt-5 text-sm font-semibold">Coverage by territory</h3>
        <ul className="mt-2 space-y-3 text-sm">{intelligence.territories.map(t=><li key={t.id}><div className="flex justify-between gap-2"><span>{t.name}</span><span>{percent(t.coverage)} · {t.due} due / {t.total}</span></div>{t.coverage!==null?<progress className="h-2 w-full accent-emerald-600" max={100} value={t.coverage} aria-label={t.name+" coverage"}/>:null}</li>)}</ul>
        <h3 className="mt-5 text-sm font-semibold">Team activity this month</h3>
        <div className="mt-2 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{["Member","Assigned","Physical visits","Unique assigned visited","Overdue tasks","Completion"].map(h=><th key={h} scope="col" className="p-2">{h}</th>)}</tr></thead><tbody>{intelligence.representatives.map(m=><tr key={m.id} className="border-t"><td className="p-2">{m.name}</td><td className="p-2">{m.assigned}</td><td className="p-2">{m.visits}</td><td className="p-2">{m.uniqueAssignedVisited}</td><td className="p-2">{m.overdue}</td><td className="p-2">{percent(m.completionRate)}</td></tr>)}</tbody></table></div>
        <h3 className="mt-5 text-sm font-semibold">Coverage gaps</h3>
        {intelligence.gaps.length===0?<p className="mt-2 text-sm text-slate-500">No offices due for review.</p>:null}
        <ul className="mt-2 space-y-2 text-sm">{intelligence.gaps.map(a=><li key={a.id}><Link href={`/accounts/${a.id}`} className="underline">{a.name}</Link><span className="block text-xs text-slate-500">{a.neverVisited?"No visit recorded":"Visit interval reached"}{a.assigned?"":" · unassigned"}</span></li>)}</ul>
      </section>
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Roster</h2>
        <ul className="mt-2 space-y-2 text-sm">
          {members.map((member) => (
            <li key={member.id}>
              <p className="font-medium">{member.user.name}</p>
              <p className="text-[#66758B]">{member.role.name} · {visitsByUser.get(member.userId) ?? 0} check-ins this month</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Territories</h2>
        {territories.length === 0 ? <p className="mt-2 text-sm text-[#66758B]">No territories assigned.</p> : null}
        <ul className="mt-2 space-y-2 text-sm">
          {territories.map((territory) => (
            <li key={territory.id}>
              <p className="font-medium">{territory.name}</p>
              <p className="text-[#66758B]">{territory.accounts.length} offices · {territory.assignments.map((item) => item.user.name).join(", ") || "Unassigned"}</p>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="text-sm font-semibold">Upcoming lunches</h2>
        <ul className="mt-2 space-y-2">
          {lunches.map((lunch) => (
            <li key={lunch.id} className="rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">
              <p className="font-medium">{lunch.account.name}</p>
              <p className="text-[#66758B]">{lunch.representative.name} · {formatWhen(lunch.slotStartsAt, lunch.timezone)}</p>
              <p className="capitalize">{lunch.status.replaceAll("_", " ").toLowerCase()}{lunch.confirmedAt ? "" : " · waiting on the office"}</p>
              <Link className="underline" href={`/lunches/${lunch.id}`}>Open</Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Catering approvals</h2>
        <p className="mt-1 text-xs text-[#66758B]">A catering decision is separate from the lunch time. Approving it does not place or pay for an order.</p>
        {cateringRequests.length === 0 ? <p className="mt-2 text-sm text-[#66758B]">No catering requests are waiting.</p> : null}
        <ul className="mt-3 space-y-3">
          {cateringRequests.map((order) => {
            const ownLunch = order.booking.representativeId === user.id;
            const lunchReady = ["SCHEDULED", "CONFIRMED", "CHANGE_REQUESTED", "COMPLETED"].includes(order.booking.status);
            return (
              <li key={order.id} className="text-sm">
                <p className="font-medium">{order.account.name}</p>
                <p className="text-[#66758B]">{order.booking.representative.name} · lunch {order.booking.status.replaceAll("_", " ").toLowerCase()} · {order.estimatedAmountCents != null ? formatCents(order.estimatedAmountCents) : "No estimate"}</p>
                {complianceEnabled && canReviewCompliance(user.roleKey) ? (
                  ownLunch || !lunchReady ? (
                    <p className="mt-1 text-xs">{ownLunch ? "You own this lunch, so someone else reviews the catering." : "The lunch time is still waiting for the representative."}</p>
                  ) : (
                    <form action={decideCateringAction} className="mt-2 grid gap-2">
                      <input type="hidden" name="bookingId" value={order.bookingId} />
                      <input name="note" placeholder="Review note" className="h-11 rounded-xl border px-3" />
                      <div className="grid grid-cols-2 gap-2">
                        <button name="decision" value="approve" className="h-11 rounded-xl bg-[#10263E] text-white" type="submit">Approve catering</button>
                        <button name="decision" value="decline" className="h-11 rounded-xl bg-white ring-1 ring-slate-200" type="submit">Decline</button>
                      </div>
                    </form>
                  )
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <h2 className="font-semibold">Policy exceptions</h2>
        <p className="mt-1 text-xs text-[#66758B]">{EXCEPTION_LIMIT}</p>
        {exceptions.length === 0 ? <p className="mt-2 text-sm text-[#66758B]">No exception requests.</p> : null}
        <ul className="mt-3 space-y-3">
          {exceptions.map((request) => (
            <li key={request.id} className="text-sm">
              <p className="font-medium capitalize">{request.status}{request.prohibited ? " · prohibited" : ""}</p>
              <p>{request.reason}</p>
              <p className="text-xs text-[#66758B]">{request.requestedBy.name}</p>
              {complianceEnabled && canReviewCompliance(user.roleKey) && request.status === "pending" ? (
                <form action={reviewExceptionAction} className="mt-2 grid gap-2">
                  <input type="hidden" name="requestId" value={request.id} />
                  <input name="note" placeholder="Review note" className="h-11 rounded-xl border px-3" />
                  <div className="grid grid-cols-2 gap-2">
                    <button name="decision" value="approve" className="h-11 rounded-xl bg-[#10263E] text-white" type="submit" disabled={request.prohibited}>Approve</button>
                    <button name="decision" value="deny" className="h-11 rounded-xl bg-white ring-1 ring-slate-200" type="submit">Deny</button>
                  </div>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
      <p className="text-xl font-semibold">{value}</p>
      <p className="text-xs text-[#66758B]">{label}</p>
    </div>
  );
}
