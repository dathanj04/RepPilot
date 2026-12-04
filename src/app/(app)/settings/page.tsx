import Link from "next/link";
import { ChevronRight, UserCircle, LogOut } from "lucide-react";
import { connection } from "next/server";
import { requireAppUser } from "@/lib/auth";
import { updateProfileAction, logoutAction } from "@/lib/actions";
import { PROFILE_TIMEZONES } from "@/lib/domain/accounts";
import { canManageOrg, canViewTeam, accountEditScope } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { RoutePreferences, PermissionStatus } from "@/components/personal-settings";
import { BusinessFeatureLink } from "@/components/billing/feature-link";
import { hasBusinessFeatures } from "@/lib/domain/paid-access";
export const instant=false;
export const metadata={title:"Settings"};
function Group({title,children}:{title:string;children:React.ReactNode}){return <section><h2 className="px-4 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</h2><div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">{children}</div></section>}
function Row({href,label,value,locked=false}:{href:string;label:string;value?:string;locked?:boolean}){return <BusinessFeatureLink href={href} locked={locked} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-[#10263E] hover:bg-slate-50"><span>{label}</span><span className="flex items-center gap-2 text-xs font-normal text-slate-500">{value}<ChevronRight className="size-4 shrink-0 text-slate-400"/></span></BusinessFeatureLink>}
export default async function SettingsPage({searchParams}:{searchParams:Promise<{notice?:string}>}){
 await connection();const {notice}=await searchParams;const user=await requireAppUser();const business=hasBusinessFeatures(user);
 const [calendars,offices]=await Promise.all([prisma.calendarConnection.findMany({where:{userId:user.id,status:"connected"},select:{provider:true}}),prisma.account.findMany({where:{...accountEditScope(user),status:"ACTIVE",latitude:{not:null},longitude:{not:null}},select:{id:true,name:true},orderBy:{name:"asc"},take:1000})]);
 return <div className="mx-auto max-w-2xl space-y-6 px-4 py-5 sm:px-6"><div className="flex items-center gap-3 rounded-2xl bg-[#10263E] p-5 text-white"><UserCircle className="size-10 text-emerald-300"/><div><h1 className="text-xl font-semibold">Settings</h1><p className="text-sm text-slate-300">{user.name} · {user.organizationName}</p></div></div>
 {notice?<p role="status" className="rounded-xl bg-white p-3 text-sm ring-1 ring-slate-200">{notice}</p>:null}
 <Group title="Calendars"><Row href="/calendar" label="Active calendars" value={calendars.length?calendars.map(c=>c.provider).join(", "):"RepPilot"}/><Row href="/calendar" label="Calendar connections" /><Row href="/calendar" label="Default calendar" value="RepPilot" /></Group>
 <Group title="Route, map & navigation defaults"><RoutePreferences userId={user.id} offices={offices}/></Group>
 <Group title="Map & field activity"><Row href="/map" label="Map view & layers"/><Row href="/route" label="Route planner"/><Row href="/tasks" label="Reminders & follow-ups"/><Row href="/notifications" label="Notifications"/><PermissionStatus/></Group>
 <Group title="Account & workspace"><details><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium">Profile & password<ChevronRight className="size-4 text-slate-400"/></summary><form action={updateProfileAction} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <label className="text-sm">Name
          <input name="name" defaultValue={user.name} required className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3" />
        </label>
        <label className="text-sm">Email
          <input value={user.email} readOnly className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-[#F5F7FA] px-3 text-[#66758B]" />
        </label>
        <label className="text-sm">Timezone
          <select name="timezone" defaultValue={PROFILE_TIMEZONES.includes(user.timezone as (typeof PROFILE_TIMEZONES)[number]) ? user.timezone : "America/Chicago"} className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3">
            {PROFILE_TIMEZONES.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
          </select>
        </label>
        <label className="text-sm">Current password
          <input name="currentPassword" type="password" autoComplete="current-password" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3" />
        </label>
        <label className="text-sm">New password
          <input name="nextPassword" type="password" autoComplete="new-password" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3" />
        </label>
        <p className="text-xs text-[#66758B]">Leave the password fields empty to keep the current password. Email changes are handled by an organization administrator.</p>
        <button className="h-12 rounded-xl bg-[#10263E] font-medium text-white" type="submit">Save settings</button>
      </form></details><Row href="/billing" label="Billing & subscription"/><Row href="/roi" label="ROI calculator"/>{canViewTeam(user.roleKey)?<Row href="/manager" label="Team management" locked={!business}/>:null}{canManageOrg(user.roleKey)||user.roleKey==="COMPLIANCE_ADMIN"?<Row href="/admin" label="Organization" locked={!business}/>:null}<Row href="/more" label="More workspace tools"/><Row href="/delete-account/confirm" label="Delete account"/></Group>
 <Group title="Support & legal"><Row href="/support" label="Contact support"/><Row href="/privacy" label="Privacy policy"/><Row href="/terms" label="Terms of use"/><a href="https://apps.apple.com/app/id6835507363" className="flex min-h-14 items-center justify-between px-4 text-sm font-medium">Share RepPilot · App Store<ChevronRight className="size-4 text-slate-400"/></a></Group>
 <form action={logoutAction}><button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#10263E]"><LogOut className="size-4"/>Sign out</button></form></div>;
}
