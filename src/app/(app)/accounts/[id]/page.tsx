import Link from "next/link";
import { OfficeResearch } from "@/components/accounts/office-research";
import { predictiveOutreach } from "@/lib/domain/predictive-outreach";
import { FollowUpComposer } from "@/components/accounts/follow-up-composer";
import { matchingPlaybooks } from "@/lib/domain/outreach-playbooks";
import { loadReferralIntelligence } from "@/lib/services/referral-intelligence";
import { RelationshipAssistant } from "@/components/accounts/relationship-assistant";
import { relationshipIntelligence } from "@/lib/domain/relationship-intelligence";
import { parseOrgSettings } from "@/lib/org-settings";
import { accountEditScope } from "@/lib/permissions";
import {hasBusinessFeatures,BUSINESS_UPGRADE} from "@/lib/domain/paid-access";
import {BusinessFeatureLink} from "@/components/billing/feature-link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireAppUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { addContactAction, addNoteAction, accountBriefAction } from "@/lib/actions";
import { formatWhen, formatDay } from "@/lib/format";
import { labelFor, ACTIVITIES, CONTACT_ROLES } from "@/lib/domain/catalog";
import { directionsUrl } from "@/lib/domain/distance";
import { revealToken } from "@/lib/services/links";
import { BriefButton, DraftButton } from "@/components/accounts/account-tools";
import { PrepareVisit } from "@/components/visits/prepare-visit";
import { PageFrame } from "@/components/ui/page";

import { safeWebsiteUrl } from "@/lib/domain/urls";

export const instant = false;

export default async function AccountPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; saved?: string; notice?: string }>;
}) {
  await connection();
  const user = await requireAppUser();
  const { id } = await params;
  const { tab = "overview", saved, notice } = await searchParams;
  const account = await prisma.account.findFirst({
    where: { id, organizationId: user.organizationId },
    include: {
      contacts: { orderBy: { isPrimary: "desc" } },
      interactions: { orderBy: { occurredAt: "desc" }, include: { participants: true, user: true } },
      notes: { orderBy: { createdAt: "desc" }, include: { author: true } },
      lunches: { orderBy: { slotStartsAt: "desc" }, include: { order: true } },
      tasks: { where: { status: "OPEN" }, orderBy: { dueDate: "asc" } },
      invitations: { where: { status: "ACTIVE" }, include: { secureLinks: true, slots: true } },
    },
  });
  if (!account) notFound();
  const tabs = ["overview", "intelligence", "contacts", "history", "notes", "lunches"] as const;
  const canSeeIntelligence = hasBusinessFeatures(user) && !!(tab === "intelligence" && await prisma.account.findFirst({where:{id,...accountEditScope(user)},select:{id:true}}));
  const intelligence = canSeeIntelligence ? relationshipIntelligence({now:new Date(),lastVisitAt:account.lastVisitAt,visitFrequencyDays:account.visitFrequencyDays,defaultDays:parseOrgSettings((await prisma.organization.findUniqueOrThrow({where:{id:user.organizationId},select:{settings:true}})).settings).staleBriefingDays,interactions:account.interactions,tasks:account.tasks,lunches:account.lunches,contactCount:account.contacts.length}) : null;
  const predictive = canSeeIntelligence && account.status==="ACTIVE" ? predictiveOutreach({accounts:[account],interactions:account.interactions,tasks:account.tasks.filter(t=>t.ownerId===user.id),lunches:account.lunches.filter(l=>l.representativeId===user.id),now:new Date(),defaultDays:intelligence?.interval??30})[0] : null;
  const referral = canSeeIntelligence ? await loadReferralIntelligence(user.organizationId, account.id) : null;
  const canSeePlaybooks = tab === "overview" && hasBusinessFeatures(user) && !!(await prisma.account.findFirst({where:{id,...accountEditScope(user)},select:{id:true}}));
  const playbooks = canSeePlaybooks ? matchingPlaybooks(parseOrgSettings((await prisma.organization.findUniqueOrThrow({where:{id:user.organizationId},select:{settings:true}})).settings).outreachPlaybooks,account.specialty,{state:account.state,territoryId:account.territoryId}) : [];
  const canEditOffice = !!(await prisma.account.findFirst({where:{id,...accountEditScope(user)},select:{id:true}}));
  const officeWebsite = safeWebsiteUrl(account.website);
  const missingDetails = [!account.phone?.trim() && "phone", !account.email?.trim() && "email", !officeWebsite && "website"].filter(Boolean);
  const directions = account.latitude != null && account.longitude != null
    ? directionsUrl({ lat: account.latitude, lng: account.longitude })
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${account.street}, ${account.city}, ${account.state} ${account.zip}`)}`;

  return (
    <PageFrame
      title={account.name}
      subtitle={`${account.street}, ${account.city}, ${account.state} ${account.zip} · ${account.specialty} · ${account.providerCount} ${account.providerCount === 1 ? "provider" : "providers"}`}
    >
      {saved ? <p className="mb-3 rounded-xl bg-[#E7F8F3] px-3 py-2 text-sm">Check-in saved to this account.</p> : null}
      {notice ? <p className="mb-3 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">{notice}</p> : null}
      {account.isDemo ? <p className="mb-3 text-xs text-[#66758B]">Fictional demonstration office.</p> : null}
      <div className="mb-3 grid grid-cols-2 gap-2">
        <Action href={`/accounts/${account.id}/check-in`} label="Check in" primary />
        <Action href={directions} label="Directions" external />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Action href={`tel:${account.phone ?? ""}`} label="Call" disabled={!account.phone?.trim()} />
        <Action href={`mailto:${account.email ?? ""}`} label="Email" disabled={!account.email?.trim()} />
        <Action href={officeWebsite || "#"} label="Website" disabled={!officeWebsite} external />
      </div>
      {missingDetails.length > 0 ? <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[#66758B]"><span>Not on file: {missingDetails.join(", ")}.</span>{canEditOffice ? <Link href={`/accounts/${account.id}/edit`} className="inline-flex min-h-9 items-center font-semibold text-[#087f5b] underline underline-offset-2">Add office details</Link> : <span>Ask your manager to update this office.</span>}</div> : null}
      <div className="mt-2"><Action href={`/lunches/new?account=${account.id}`} label="Schedule lunch" locked={!hasBusinessFeatures(user)} /></div>
      {canEditOffice && !account.isDemo && missingDetails.length > 0 ? <OfficeResearch id={account.id} name={account.name} address={[account.street,account.city,account.state,account.zip].join(", ")} /> : null}
      <nav aria-label="Account sections" className="mt-5 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-200/60 p-1.5 sm:grid-cols-6">
        {tabs.map((item) => (
          <BusinessFeatureLink locked={(item==="lunches"||item==="intelligence")&&!hasBusinessFeatures(user)} key={item} href={`/accounts/${account.id}?tab=${item}`} className={`flex min-h-11 min-w-0 items-center justify-center rounded-xl px-1 text-center text-xs font-medium capitalize sm:text-sm ${tab === item ? "bg-[#10263E] text-white" : "bg-white text-[#10263E]"}`}>
            {item}
          </BusinessFeatureLink>
        ))}
      </nav>
      <div className="mt-4">
        {tab === "overview" ? (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div className="lg:col-span-2">
              <PrepareVisit organizationId={user.organizationId} userId={user.id} accountId={account.id} timeZone={user.timezone} />
            </div>
            {playbooks.length>0?<div className="lg:col-span-2 space-y-3"><Card><h2 className="font-semibold text-[#10263E]">Published outreach playbooks</h2><p className="mt-1 text-xs text-slate-500">Matching strategies appear from most geographically specific to national. Open commitments take priority; visit intervals are suggestions only.</p>{playbooks.map((p,i)=><details key={p.id} open={i===0} className="mt-3 rounded-xl border p-3"><summary className="cursor-pointer font-medium">{p.title} · {[p.region,p.state,p.territoryId?"Assigned territory":""].filter(Boolean).join(" / ")||"National"}</summary><p className="mt-2">{p.objective}</p><p className="text-xs text-slate-500">Recommended interval: {p.cadenceDays} days · {p.specialty||"All specialties"}</p>{(["talkingPoints","resources","followUps"] as const).map(k=>p[k].length?<div key={k} className="mt-3"><h3 className="font-medium">{({talkingPoints:"Talking points",resources:"Resources",followUps:"Suggested follow-ups"})[k]}</h3><ul className="list-disc pl-5">{p[k].map((v,j)=><li key={j}>{v}</li>)}</ul></div>:null)}</details>)}</Card></div>:null}
            <div className="space-y-3">
              <Card>
                <h2 className="font-semibold text-[#10263E]">Office profile</h2>
                <p className="mt-2">Primary contact: {account.contacts.find((contact) => contact.isPrimary)?.name ?? "Not on file"}</p>
                <p>Last visit: {account.lastVisitAt ? formatDay(account.lastVisitAt, user.timezone) : "Not yet visited"}</p>
                <p>Visit frequency: {account.visitFrequencyDays == null ? "Workspace default" : `Every ${account.visitFrequencyDays} days`}</p>
                <p>Next follow-up: {account.nextFollowUpAt ? formatDay(account.nextFollowUpAt, user.timezone) : "None"}</p>
                <p>Hours: {account.officeHours ?? "Not recorded"}</p>
                <p>Phone: {account.phone ?? "Not on file"}</p>
                <p>Referral communication preference: {account.referralCommunicationPreference ?? "Not recorded"}</p>
                <p className="text-xs text-[#66758B]">Referral counts appear only after a verified CRM sync. A missing sync is not zero.</p>
              </Card>
              <Card>
                <h2 className="font-semibold text-[#10263E]">Upcoming follow-ups</h2>
                {account.tasks.length === 0 ? <p className="mt-2 text-[#66758B]">No open follow-ups.</p> : null}
                <ul className="mt-2 space-y-2">
                  {account.tasks.map((task) => (
                    <li key={task.id} className="rounded-xl bg-[#F5F7FA] p-3">{task.title}{task.dueDate ? ` · ${formatDay(task.dueDate, user.timezone)}` : ""}</li>
                  ))}
                </ul>
              </Card>
            </div>
            <div className="space-y-3">
              <BriefButton accountId={account.id} load={accountBriefAction} />
              {canSeePlaybooks?<FollowUpComposer key={account.id} accountId={account.id}/>:<DraftButton accountId={account.id}/>}
              <Card>
                <h2 className="font-semibold text-[#10263E]">Recent history</h2>
                {account.interactions.length === 0 ? <p className="mt-2 text-[#66758B]">No visits yet.</p> : null}
                <ul className="mt-2 space-y-2">
                  {account.interactions.slice(0, 3).map((interaction) => (
                    <li key={interaction.id} className="rounded-xl bg-[#F5F7FA] p-3">
                      <p className="text-xs text-[#66758B]">{formatWhen(interaction.occurredAt, user.timezone)}</p>
                      <p className="font-medium capitalize">{interaction.type.replaceAll("_", " ")}</p>
                      <p>{interaction.summary || "No summary."}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        ) : null}
        {tab === "intelligence" && predictive?<section className="mb-4 rounded-xl border bg-white p-4"><h2 className="font-semibold">Outreach priority · {predictive.priority}</h2><p className="mt-2 text-sm">{predictive.action}</p><p className="mt-2 text-sm">Recorded engagements: {predictive.recent} recent 30 days / {predictive.previous} prior 30 days.</p><ul className="mt-2 list-disc pl-5 text-xs text-slate-500">{predictive.signals.map(s=><li key={s.code}>{s.reason}</li>)}</ul><p className="mt-2 text-xs text-slate-500">Activity-based signals, not predicted referral volume.</p></section>:null}
        {tab === "intelligence" && !hasBusinessFeatures(user) ? <p className="rounded-xl bg-white p-4 text-sm">{BUSINESS_UPGRADE} <Link href="/billing?upgrade=business" className="underline">View plans</Link></p>:null}
        {tab === "intelligence" && hasBusinessFeatures(user) && !intelligence ? <p className="text-sm">Relationship intelligence is available for accounts you can manage.</p>:null}
        {tab === "intelligence" && intelligence ? <div className="space-y-4">
          <RelationshipAssistant key={account.id} accountId={account.id}/>
          <Card><p className="text-xs font-medium text-slate-500">Account attention indicator</p><h2 className="mt-1 text-xl font-semibold">{intelligence.status}</h2><p className="mt-2">{intelligence.reason}</p><p className="mt-1 text-xs text-slate-500">Visit interval: {intelligence.interval} days · based on recorded activity, not a relationship score.</p></Card>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[
            ["Recorded physical visits",intelligence.physicalVisits],["Recorded outreach interactions",intelligence.engagements],["Days since last visit",intelligence.daysSinceVisit??"Not recorded"],["Completed lunches",intelligence.completedLunches],["Open follow-ups",intelligence.openTasks],["Overdue follow-ups",intelligence.overdue]
          ].map(([label,value])=><Card key={label}><p className="text-xl font-semibold">{value}</p><p className="text-xs text-slate-500">{label}</p></Card>)}</div>
          <p className="text-xs text-slate-500">Visit, interaction and lunch counts cover the trailing 90 days; open tasks reflect current status. Counts are organization-wide for this practice.</p>
          <Card><h2 className="font-semibold">Recommended next action</h2><p className="mt-2">{intelligence.recommendation}</p><div className="mt-3 flex gap-3"><Link href="/tasks" className="underline">Review tasks</Link><Link href={`/accounts/${account.id}/check-in`} className="underline">Record visit</Link></div></Card>
          <Card><h2 className="font-semibold">Engagement by activity</h2>{Object.keys(intelligence.activity).length===0?<p className="mt-2 text-slate-500">No qualifying outreach interactions recorded in this period.</p>:<ul className="mt-2 space-y-2">{Object.entries(intelligence.activity).map(([type,count])=><li key={type} className="flex justify-between gap-2"><span className="capitalize">{type.replaceAll("_"," ")}</span><span>{count}</span></li>)}</ul>}</Card>
          <Card><h2 className="font-semibold">Referral intelligence</h2>
          <p className="mt-2 text-sm font-medium">{referral?.status??"Unavailable"}</p>
          {referral?.status==="Verified"?<>
            <p className="mt-1 text-xs text-slate-500">Source: {referral.provider} · Last verified {referral.asOf?formatWhen(new Date(referral.asOf),user.timezone):"Unavailable"}</p>
            <div className="mt-3 grid grid-cols-2 gap-3">{[["Past 30 days",referral.count30],["Previous 30 days",referral.previous30],["Past 90 days",referral.count90],["30-day change",referral.trend]].map(([label,value])=><div key={label} className="rounded-xl border p-3"><p className="text-xl font-semibold">{value??"Unavailable"}</p><p className="text-xs text-slate-500">{label}</p></div>)}</div>
            <h3 className="mt-4 font-medium">Verified snapshot history</h3><p className="text-xs text-slate-500">Rolling 30-day counts by snapshot date. Overlapping windows must not be added together.</p>
            <ul className="mt-2 space-y-1">{referral.history.map(h=><li key={h.date} className="flex justify-between"><span>{h.date} UTC</span><span>{h.count30}</span></li>)}</ul>
          </>:<p className="mt-2 text-slate-500">Referral counts are unavailable until a current, verified snapshot is linked to an approved CRM source.</p>}
          <p className="mt-2 text-xs text-slate-500">No referral estimates are generated from visits, lunches or CRM opportunities.</p></Card>
        </div>:null}
        {tab === "contacts" ? (
          <div className="space-y-3">
            {account.contacts.map((contact) => (
              <Card key={contact.id}>
                <p className="font-medium">{contact.name} {contact.isPrimary ? "· Primary" : ""}</p>
                <p className="text-sm text-[#66758B]">{labelFor(CONTACT_ROLES, contact.roleLabel)}</p>
                {contact.phone ? <a className="text-sm underline" href={`tel:${contact.phone}`}>{contact.phone}</a> : null}
                {contact.email ? <a className="block text-sm underline" href={`mailto:${contact.email}`}>{contact.email}</a> : null}
              </Card>
            ))}
            <form action={addContactAction} className="grid gap-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
              <input type="hidden" name="accountId" value={account.id} />
              <input name="name" placeholder="Name" className="h-11 rounded-xl border px-3" required />
              <select name="roleLabel" className="h-11 rounded-xl border px-3">{CONTACT_ROLES.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}</select>
              <input name="email" placeholder="Email" className="h-11 rounded-xl border px-3" />
              <input name="phone" placeholder="Phone" className="h-11 rounded-xl border px-3" />
              <label className="text-sm"><input type="checkbox" name="isPrimary" className="mr-2" />Primary contact</label>
              <button className="h-11 rounded-xl bg-[#10263E] text-white" type="submit">Add contact</button>
            </form>
          </div>
        ) : null}
        {tab === "history" ? (
          <ol className="space-y-3">
            {account.interactions.length === 0 ? <p className="text-sm text-[#66758B]">No visits yet.</p> : null}
            {account.interactions.map((interaction) => (
              <li key={interaction.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <p className="text-xs text-[#66758B]">{formatWhen(interaction.occurredAt, user.timezone)} · {interaction.user.name}</p>
                <p className="font-medium capitalize">{interaction.type.replaceAll("_", " ")}{interaction.outcome ? ` · ${interaction.outcome.replaceAll("_", " ")}` : ""}</p>
                <p className="mt-1 text-sm">{interaction.summary || "No summary."}</p>
                <p className="mt-1 text-xs text-[#66758B]">{interaction.participants.map((person) => person.name).join(", ")}</p>
                <p className="text-xs">{interaction.completedActivities.map((activity) => labelFor(ACTIVITIES, activity)).join(" · ")}</p>
                <Link href={`/accounts/${account.id}/history/${interaction.id}`} className="mt-2 inline-block text-sm underline">Edit</Link>
              </li>
            ))}
          </ol>
        ) : null}
        {tab === "notes" ? (
          <div className="space-y-3">
            <form action={addNoteAction} className="grid gap-2">
              <input type="hidden" name="accountId" value={account.id} />
              <textarea name="body" rows={3} placeholder="Office note. No patient information." className="rounded-xl border p-3" />
              <button className="h-11 rounded-xl bg-[#10263E] text-white" type="submit">Save note</button>
            </form>
            {account.notes.map((note) => (
              <Card key={note.id}>
                <p className="text-sm">{note.body}</p>
                <p className="text-xs text-[#66758B]">{note.author.name} · {formatDay(note.createdAt, user.timezone)}</p>
              </Card>
            ))}
          </div>
        ) : null}
        {tab === "lunches" && !hasBusinessFeatures(user)?<p className="rounded-xl bg-white p-4 text-sm">{BUSINESS_UPGRADE} <Link href="/billing?upgrade=business" className="underline">View plans</Link></p>:null}
        {tab === "lunches" && hasBusinessFeatures(user) ? (
          <div className="space-y-3">
            {account.invitations.map((invitation) => {
              const link = invitation.secureLinks.find((item) => item.purpose === "invitation" && !item.revokedAt);
              let url = "";
              if (link) {
                try { url = `/i/${revealToken(link.tokenCiphertext)}`; } catch { url = ""; }
              }
              return (
                <Card key={invitation.id}>
                  <p className="font-medium">Open invitation</p>
                  <p className="text-sm">{invitation.purpose}</p>
                  <p className="text-xs text-[#66758B]">{invitation.slots.length} offered times · expires {formatDay(invitation.expiresAt, user.timezone)}</p>
                  {url ? <Link className="text-sm underline" href={url}>Open clinic link</Link> : null}
                </Card>
              );
            })}
            {account.lunches.map((lunch) => (
              <Link key={lunch.id} href={`/lunches/${lunch.id}`} className="block rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <p className="font-medium">{formatWhen(lunch.slotStartsAt, user.timezone)}</p>
                <p className="text-sm capitalize text-[#66758B]">{lunch.status.replaceAll("_", " ").toLowerCase()} · {lunch.order?.status.replaceAll("_", " ").toLowerCase()}</p>
              </Link>
            ))}
            <div className="flex flex-wrap gap-2">
              <Link href={`/lunches/new?account=${account.id}`} className="inline-flex h-11 items-center rounded-xl bg-[#19B78A] px-4 font-semibold text-[#06281f]">Schedule lunch</Link>
              <Link href={`/spending?account=${account.id}`} className="inline-flex h-11 items-center rounded-xl bg-white px-4 text-sm ring-1 ring-slate-200">Spending ledger</Link>
            </div>
          </div>
        ) : null}
      </div>
      {canEditOffice ? <Link href={`/accounts/${account.id}/edit`} className="mt-6 inline-flex h-11 items-center rounded-xl px-4 text-sm font-medium ring-1 ring-slate-200">Edit office</Link> : null}
    </PageFrame>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">{children}</div>;
}

function Action({ href, label, disabled, external, primary,locked=false }: { href: string; label: string; disabled?: boolean; external?: boolean; primary?: boolean;locked?:boolean }) {
  const className = `grid min-h-11 min-w-0 place-items-center rounded-xl px-2 text-center text-sm font-medium ${primary ? "bg-[#19B78A] text-[#06281f]" : "bg-white ring-1 ring-slate-200"}`;
  if (disabled) return <span aria-disabled="true" className="grid min-h-11 min-w-0 place-items-center rounded-xl border border-slate-200 bg-slate-100 px-2 text-center text-sm font-medium text-slate-500" title="Not on file">{label}</span>;
  if(locked)return <BusinessFeatureLink locked href={href} className={className}>{label}</BusinessFeatureLink>;
  if (external) return <a className={className} href={href} target="_blank" rel="noreferrer">{label}</a>;
  return <Link className={className} href={href}>{label}</Link>;
}
