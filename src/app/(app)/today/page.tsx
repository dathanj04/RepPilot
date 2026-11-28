import Link from "next/link";
import { predictiveOutreach } from "@/lib/domain/predictive-outreach";
import { matchingPlaybooks } from "@/lib/domain/outreach-playbooks";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { dailyOutreach, availableFocus, validateFocus } from "@/lib/domain/daily-outreach";
import { modelJson } from "@/lib/ai/provider";
import { effectiveVisitFrequency } from "@/lib/domain/visit-frequency";
import { territoryPriorities } from "@/lib/domain/territory-priorities";
import { hasBusinessFeatures } from "@/lib/domain/paid-access";
import { accountEditScope } from "@/lib/permissions";
import { connection } from "next/server";
import { requireAppUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseOrgSettings } from "@/lib/org-settings";
import { buildDailyBriefing, greetingFor, narrativeUsesOnlyAllowedNumbers } from "@/lib/domain/briefing";
import { polishBriefing } from "@/lib/ai/gemini";
import { hourInZone, formatWhen } from "@/lib/format";
import { processDueReminders } from "@/lib/services/reminders";
import { deliverEmail } from "@/lib/email/send";
import { renderReminderEmail } from "@/lib/email/templates";
import { appUrl } from "@/lib/permissions";
import { MetricCard, PageFrame } from "@/components/ui/page";
import { focusThemes, visitCards } from "@/lib/services/visit-intelligence";

export const instant = false;
export const metadata = { title: "Today" };

export default async function TodayPage() {
  await connection();
  const user = await requireAppUser();
  const now = new Date();
  await processDueReminders(prisma, now, {
    appUrl: appUrl(),
    render: renderReminderEmail,
    send: deliverEmail,
  });
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: user.organizationId } });
  const settings = parseOrgSettings(org.settings);
  const localDay = formatInTimeZone(now,user.timezone,"yyyy-MM-dd");
  const nextDay = new Date(localDay+"T00:00:00Z");
  nextDay.setUTCDate(nextDay.getUTCDate()+1);
  const start = fromZonedTime(localDay+"T00:00:00",user.timezone);
  const end = fromZonedTime(nextDay.toISOString().slice(0,10)+"T00:00:00",user.timezone);
  const week = new Date(now);
  week.setDate(week.getDate() + 7);

  const [tasks, lunches, accounts, route] = await Promise.all([
    prisma.followUpTask.findMany({
      where: { organizationId: user.organizationId, ownerId: user.id, status: "OPEN" },
      include: { account: true },
      orderBy: { dueDate: "asc" },
    }),
    prisma.lunchBooking.findMany({
      where: {
        organizationId: user.organizationId,
        representativeId: user.id,
        status: { notIn: ["CANCELED", "COMPLETED"] },
        slotStartsAt: { gte: now },
      },
      include: { account: true },
      orderBy: { slotStartsAt: "asc" },
    }),
    prisma.account.findMany({ where: { ...accountEditScope(user), status: "ACTIVE" } }),
    prisma.dailyRoute.findFirst({
      where: { organizationId: user.organizationId, userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { stops: { include: { account: true }, orderBy: { position: "asc" } } },
    }),
  ]);

  const dueToday = tasks.filter((task) => task.dueDate && task.dueDate < end);
  const pendingConfirmations = lunches.filter((lunch) => lunch.status === "SCHEDULED" || lunch.status === "CHANGE_REQUESTED");
  const staleAccounts = accounts.filter((account) => {
    if (!account.lastVisitAt) return true;
    return (now.getTime() - account.lastVisitAt.getTime()) / 86400000 >= effectiveVisitFrequency(account.visitFrequencyDays, settings.staleBriefingDays);
  }).length;
  const todaysVisits = lunches.filter((lunch) => lunch.slotStartsAt < week).length + (route?.stops.length ?? 0);
  const calculated = buildDailyBriefing({
    plannedVisits: route?.stops.length ?? 0,
    lunches: lunches.length,
    pendingConfirmations: pendingConfirmations.length,
    followUpsDue: dueToday.length,
    staleAccounts,
    staleDays: settings.staleBriefingDays,
  });
  const allowed = [route?.stops.length ?? 0, lunches.length, pendingConfirmations.length, dueToday.length, staleAccounts, settings.staleBriefingDays, todaysVisits];
  const polished = await polishBriefing(calculated, allowed);
  const briefing = narrativeUsesOnlyAllowedNumbers(polished, allowed) ? polished : calculated;
  const nextStop = route?.stops[0]?.account ?? accounts.find((account) => account.nextFollowUpAt && account.nextFollowUpAt <= end) ?? null;
  const greeting = greetingFor(hourInZone(now, user.timezone), user.name);
  const [cards, themes] = await Promise.all([
    visitCards(prisma, {
      organizationId: user.organizationId,
      userId: user.id,
      timeZone: user.timezone,
      now,
      staleDays: settings.staleBriefingDays,
    }),
    focusThemes(prisma, { organizationId: user.organizationId, userId: user.id, timeZone: user.timezone, now }),
  ]);

  if (accounts.length === 0 && tasks.length === 0 && lunches.length === 0 && !route?.stops.length) {
    return <PageFrame title={greeting} subtitle="Add your practices to start planning visits and tracking follow-ups.">
      <section className="max-w-4xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <p className="text-xs font-medium text-slate-500">New workspace</p>
        <h2 className="mt-2 text-xl font-semibold">Set up your territory</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">Your dashboard will fill in as you add practices, save routes, and record visits. Start with one practice or import a list.</p>
        <div className="mt-6 flex flex-wrap gap-3"><Link href="/accounts/new" className="inline-flex min-h-11 items-center rounded-lg bg-[#087f5b] px-4 text-sm font-medium text-white">Add your first practice</Link><Link href="/accounts#account-import" className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 px-4 text-sm font-medium">Import accounts from CSV</Link></div>
        <div className="mt-8 grid gap-6 border-t border-slate-100 pt-6 sm:grid-cols-3">
          <div><h3 className="text-sm font-semibold">1. Add practices</h3><p className="mt-2 text-sm leading-6 text-slate-500">Keep addresses, contacts, and notes together.</p></div>
          <div><h3 className="text-sm font-semibold">2. Plan a route</h3><p className="mt-2 text-sm leading-6 text-slate-500">Choose stops for your next field day.</p></div>
          <div><h3 className="text-sm font-semibold">3. Record visits</h3><p className="mt-2 text-sm leading-6 text-slate-500">Save the conversation and set the next follow-up.</p></div>
        </div>
      </section>
    </PageFrame>;
  }

  const visits = route?.stops ?? [];
  const priorities = territoryPriorities(accounts, tasks, hasBusinessFeatures(user) ? lunches : [], now, settings.staleBriefingDays);

  const business = hasBusinessFeatures(user);
  const predictive = business ? predictiveOutreach({accounts, tasks, lunches, now, defaultDays:settings.staleBriefingDays, interactions:await prisma.accountInteraction.findMany({where:{organizationId:user.organizationId,accountId:{in:accounts.map(a=>a.id)},occurredAt:{gte:new Date(+now-60*86400000),lte:now}},select:{accountId:true,occurredAt:true,type:true,outcome:true}})}) : [];
  const predictiveAccounts = new Map(accounts.map(a=>[a.id,a]));
  const [todayMeetings,todayLunches] = business ? await Promise.all([
    prisma.meeting.findMany({where:{organizationId:user.organizationId,userId:user.id,status:"CONFIRMED",startsAt:{lt:end},endsAt:{gt:now}},select:{id:true,accountId:true,startsAt:true,endsAt:true}}),
    prisma.lunchBooking.findMany({where:{organizationId:user.organizationId,representativeId:user.id,status:{in:["SCHEDULED","CONFIRMED"]},slotStartsAt:{lt:end},slotEndsAt:{gt:now}},include:{account:true}}),
  ]) : [[],[]];
  const accountNames=new Map(accounts.map(a=>[a.id,a.name]));
  const plan=dailyOutreach({now,dayStart:start,dayEnd:end,tasks,priorities,themes,routeAccountIds:route&&route.routeDate>=start&&route.routeDate<end?route.stops.map(s=>s.accountId):[],appointments:[
    ...todayLunches.map(l=>({id:l.id,accountId:l.accountId,name:l.account.name,startsAt:l.slotStartsAt,endsAt:l.slotEndsAt,kind:"lunch" as const})),
    ...todayMeetings.map(m=>({id:m.id,accountId:m.accountId,name:m.accountId?accountNames.get(m.accountId)??"Confirmed meeting":"Confirmed meeting",startsAt:m.startsAt,endsAt:m.endsAt,kind:"meeting" as const})),
  ]});
  const focusOptions=availableFocus(plan);
  const suggestedFocus=focusOptions.length>1?validateFocus(await modelJson("Select exactly one focus from these permitted choices, without adding anything. Return JSON with focus. "+JSON.stringify(focusOptions),"daily_outreach"),focusOptions):null;
  const focus=suggestedFocus??focusOptions[0];
  return (
    <PageFrame title={greeting} subtitle={briefing} action={<Link className="inline-flex h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-medium text-white" href="/map">Open map</Link>}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Visits planned" value={String(visits.length)} hint="Saved route stops" />
        <MetricCard label="Lunches scheduled" value={String(lunches.length)} hint="Upcoming appointments" />
        <MetricCard label="Pending confirmations" value={String(pendingConfirmations.length)} hint="Awaiting a response" />
        <MetricCard label="Follow-ups due" value={String(dueToday.length)} hint={`${staleAccounts} offices due for visit review`} />
      </div>
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold text-[#10263E]">Daily outreach plan</h2><span className="text-xs text-slate-500">{suggestedFocus?"AI-selected focus":"Record-based plan"}</span></div>
        <p className="mt-2 text-sm">{focus??"No priority actions recorded yet."}</p>
        <p className="mt-1 text-xs text-slate-500">Suggested agenda for your local day, not a booked itinerary. Review commitments before adding stops.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><h3 className="text-sm font-semibold">Scheduled commitments</h3>{!plan.appointments.length&&!plan.routeCount?<p className="text-xs text-slate-500">None recorded for today.</p>:null}
            {plan.routeCount>0?<Link href="/route" className="block text-sm underline">{plan.routeCount} saved route stops today</Link>:null}
            <ul className="mt-2 space-y-2">{plan.appointments.map(a=><li key={a.kind+a.id} className="text-sm"><Link href={a.kind==="lunch"?`/lunches/${a.id}`:"/calendar"} className="underline">{a.name}</Link><span className="block text-xs text-slate-500">{formatWhen(a.startsAt,user.timezone)} · {a.kind}</span></li>)}</ul>
          </div>
          <div><h3 className="text-sm font-semibold">Follow-ups · {plan.dueCount} due, {plan.overdueCount} overdue</h3><ul className="mt-2 space-y-2">{plan.dueTasks.map(t=><li key={t.id} className="text-sm"><Link href="/tasks" className="underline">{t.title}</Link></li>)}</ul>{plan.dueCount>plan.dueTasks.length?<Link href="/tasks" className="text-xs underline">See all due tasks</Link>:null}</div>
          <div><h3 className="text-sm font-semibold">Suggested visits</h3><ul className="mt-2 space-y-2">{plan.candidates.map(a=><li key={a.id} className="text-sm"><Link href={`/accounts/${a.id}`} className="underline">{a.name}</Link><span className="block text-xs text-slate-500">{a.heading}</span></li>)}</ul>{plan.candidates.length?<Link href="/route?priorities=1" className="mt-2 inline-block text-sm underline">Review priority route</Link>:<p className="text-xs text-slate-500">No additional visit suggestions.</p>}</div>
          <div><h3 className="text-sm font-semibold">Monthly focus</h3><ul className="mt-2 space-y-1 text-sm">{plan.themes.map(t=><li key={t.id}>{t.title}</li>)}</ul>{!plan.themes.length?<p className="text-xs text-slate-500">No current themes assigned.</p>:null}</div>
        </div>
      </section>
      {business?<section className="mt-6 rounded-xl border border-slate-200 bg-white p-5"><h2 className="font-semibold text-[#10263E]">Intelligent outreach priorities</h2><p className="mt-1 text-xs text-slate-500">Record-based recommendations, not referral predictions. Review scheduled commitments before planning visits.</p><ul className="mt-3 grid gap-3 sm:grid-cols-2">{predictive.slice(0,8).map(item=>{const a=predictiveAccounts.get(item.id);const playbook=a?matchingPlaybooks(settings.outreachPlaybooks,a.specialty,{state:a.state,territoryId:a.territoryId})[0]:null;return <li key={item.id} className="rounded-xl border p-3"><div className="flex flex-wrap justify-between gap-2"><Link href={`/accounts/${item.id}?tab=intelligence`} className="font-medium underline">{item.name}</Link><span className="text-xs capitalize">{item.priority}</span></div><p className="mt-2 text-sm">{item.action}</p><ul className="mt-1 list-disc pl-4 text-xs text-slate-500">{item.signals.map(signal=><li key={signal.code}>{signal.reason}</li>)}</ul>{playbook?<p className="mt-2 text-xs">Published playbook: {playbook.title}</p>:null}</li>;})}</ul>{!predictive.length?<p className="mt-3 text-sm text-slate-500">No priority signals in accessible active practices.</p>:null}<p className="mt-3 text-xs text-slate-500">Showing up to eight practices from {predictive.length} with recorded priority signals.</p><Link href="/route?priorities=predictive" className="mt-2 inline-block text-sm underline">Review suggested return and introductory visits</Link></section>:null}
      <div className="mt-6 grid items-start gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-1">
          <p className="text-xs font-medium tracking-wide text-slate-500">Next stop</p>
          {nextStop ? (
            <>
              <h2 className="mt-2 text-xl font-semibold">{nextStop.name}</h2>
              <p className="mt-1 text-sm text-slate-500">{nextStop.street}, {nextStop.city}</p>
              <p className="mt-3 text-xs text-slate-500">Driving time is not shown. Open the map for the office pin.</p>
              <div className="mt-4 flex gap-2">
                <Link className="inline-flex h-11 items-center rounded-xl bg-[#087f5b] px-4 text-sm font-semibold text-white" href={`/accounts/${nextStop.id}/check-in`}>Check in</Link>
                <Link className="inline-flex h-11 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium" href={`/accounts/${nextStop.id}`}>Account</Link>
              </div>
            </>
          ) : <p className="mt-3 text-sm text-slate-500">No suggested stop yet. Add offices or save a route.</p>}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-[#10263E]">Today&apos;s visits</h2>
            <Link className="text-sm font-medium text-[#10263E]" href="/route">Route</Link>
          </div>
          {visits.length === 0 ? <p className="text-sm text-[#66758B]">No saved stops. Plan a route when you know the order.</p> : null}
          <ul className="space-y-2">
            {visits.map((stop, index) => (
              <li key={stop.id}>
                <Link href={`/accounts/${stop.accountId}/check-in`} className="flex items-center gap-3 rounded-xl bg-[#F5F7FA] px-3 py-3">
                  <span className="grid size-8 place-items-center rounded-full bg-[#10263E] text-sm font-semibold text-white">{index + 1}</span>
                  <span>
                    <span className="block font-medium">{stop.account.name}</span>
                    <span className="block text-xs text-[#66758B]">{stop.account.city}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-[#10263E]">Upcoming lunches</h2>
              <Link className="text-sm font-medium text-[#10263E]" href="/lunches">All</Link>
            </div>
            {lunches.length === 0 ? <p className="text-sm text-[#66758B]">No lunches on the books.</p> : null}
            <ul className="space-y-2">
              {lunches.slice(0, 3).map((lunch) => (
                <li key={lunch.id}>
                  <Link href={`/lunches/${lunch.id}`} className="block rounded-xl bg-[#F5F7FA] px-3 py-3">
                    <span className="block font-medium">{lunch.account.name}</span>
                    <span className="block text-xs text-[#66758B]">{formatWhen(lunch.slotStartsAt, user.timezone)} · {lunch.status.replaceAll("_", " ").toLowerCase()}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-[#10263E]">Follow-ups</h2>
              <Link className="text-sm font-medium text-[#10263E]" href="/tasks">Tasks</Link>
            </div>
            {dueToday.length === 0 ? <p className="text-sm text-[#66758B]">Nothing due today.</p> : null}
            <ul className="space-y-2">
              {dueToday.slice(0, 4).map((task) => (
                <li key={task.id}>
                  <Link href="/tasks" className="block rounded-xl bg-[#F5F7FA] px-3 py-3">
                    <span className="block font-medium">{task.title}</span>
                    <span className="block text-xs text-[#66758B]">{task.account?.name ?? "Follow-up"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-[#10263E]">Priority accounts</h2>
        <p className="mt-1 text-sm text-[#66758B]">Suggested next actions across your accessible accounts, based on recorded activity. Not a driving route or referral prediction.</p>
        {priorities.length > 0 ? <Link className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-[#10263E] px-4 text-sm font-medium text-white" href="/route?priorities=1">Plan priority route</Link> : null}
        {priorities.length === 0 ? <p className="mt-3 text-sm text-slate-500">No priority accounts based on current records.</p> : null}
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {priorities.map(item => <li key={item.id} className="rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-medium text-slate-500">{item.heading}</p>
            <Link href={`/accounts/${item.id}`} className="mt-1 block font-semibold text-[#10263E] underline">{item.name}</Link>
            <p className="mt-1 text-sm">{item.detail}</p>
            <p className="mt-1 text-xs text-slate-500">{item.reason}</p>
          </li>)}
        </ul>
      </section>
      {themes.length > 0 ? <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-[#10263E]">This month&apos;s focus</h2>
        <ul className="mt-3 space-y-3">
          {themes.map((theme) => (
            <li key={theme.id}>
              <p className="font-medium">{theme.title}</p>
              <p className="text-sm text-[#66758B]">{theme.description}</p>
              {theme.talkingPoints[0] ? <p className="mt-1 text-sm">{theme.talkingPoints[0]}</p> : null}
              {theme.resources.length > 0 ? <p className="mt-1 text-xs text-[#66758B]">Resources: {theme.resources.join(", ")}</p> : null}
            </li>
          ))}
        </ul>
      </section> : null}
      <section className="mt-8">
        <h2 className="font-semibold text-[#10263E]">Visit preparation</h2>
        <p className="mt-1 text-sm text-[#66758B]">Review recent visits, open follow-ups, and available referral data.</p>
        {cards.length === 0 ? <p className="mt-3 text-sm text-[#66758B]">No open follow-up or saved stop needs a recommendation.</p> : null}
        <ul className="mt-3 grid gap-3 lg:grid-cols-2">
          {cards.map((card) => (
            <li key={card.accountId} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="font-semibold text-[#10263E]">{card.name}</p>
              <p className="text-xs text-[#66758B]">Last visit: {card.lastVisit}</p>
              <p className="mt-2 text-sm">{card.referralLabel}</p>
              <p className="mt-1 text-sm">{card.reason}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link className="inline-flex h-10 items-center rounded-xl bg-white px-3 text-sm ring-1 ring-slate-200" href={`/accounts/${card.accountId}`}>View practice</Link>
                <Link className="inline-flex h-10 items-center rounded-xl bg-white px-3 text-sm ring-1 ring-slate-200" href={`/accounts/${card.accountId}#brief`}>Prepare for visit</Link>
                <Link className="inline-flex h-10 items-center rounded-xl bg-[#19B78A] px-3 text-sm font-semibold text-[#06281f]" href={`/accounts/${card.accountId}/check-in`}>Start check-in</Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </PageFrame>
  );
}
