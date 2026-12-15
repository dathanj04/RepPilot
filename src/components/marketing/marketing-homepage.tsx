import Link from "next/link";
import { GoogleTagManager } from "@/components/marketing/google-tag-manager";
import {
  ArrowRight, BarChart3, Bell, CalendarDays, Check, CheckCircle2, ChevronDown,
  Clock3, ClipboardList, Compass, Layers3, Mail, MapPin, Menu, Navigation,
  PlayCircle, Route, Sparkles, Users, Zap,
} from "lucide-react";
import { BrandLogo } from "@/components/brand";

const quickFeatures = [
  { icon: Route, name: "Route planning" },
  { icon: Bell, name: "Follow-up reminders" },
  { icon: MapPin, name: "Sales mapping" },
  { icon: Users, name: "Territory management" },
  { icon: Layers3, name: "Saved practice accounts" },
  { icon: BarChart3, name: "Activity reporting" },
  { icon: CalendarDays, name: "Lunch & learn scheduling" },
  { icon: Sparkles, name: "AI-assisted briefings" },
];

const workflows = [
  { icon: Route, title: "Sales route planner", description: "Build a practical schedule of office visits and visualize the stops on a map." },
  { icon: MapPin, title: "Sales mapping", description: "View practice accounts and nearby opportunities from a territory-first map." },
  { icon: Users, title: "Account management", description: "Keep offices, visit history, notes and next actions in one organized workspace." },
  { icon: Bell, title: "Follow-up reminders", description: "Track next steps so important conversations don't disappear after the visit." },
];

function ButtonLink({ href, children, secondary = false }: { href: string; children: React.ReactNode; secondary?: boolean }) {
  return <Link href={href} className={secondary
    ? "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-blue-400/70 px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
    : "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#1863f6] px-5 py-3 text-center text-sm font-semibold text-white shadow-[0_8px_28px_rgba(24,99,246,.24)] transition hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"}>{children}</Link>;
}

function MockRoute() {
  return <div aria-label="Illustration of a route connecting healthcare practice stops" role="img" className="relative mx-auto w-full max-w-[410px] rounded-[2.7rem] border-[9px] border-[#303d5e] bg-[#f8fbff] p-2 shadow-[0_30px_90px_rgba(0,0,0,.5)] ring-2 ring-slate-400/30">
    <div className="absolute left-1/2 top-2 z-20 h-5 w-28 -translate-x-1/2 rounded-full bg-[#07132a]" />
    <div className="overflow-hidden rounded-[2rem] bg-white">
      <div className="flex items-center justify-between bg-[#071b3c] px-5 pb-3 pt-8 text-sm font-bold text-white"><span>RepPilot</span><Navigation size={18} /></div>
      <div className="relative h-[390px] overflow-hidden bg-[#e4f4f4] sm:h-[460px]">
        <svg viewBox="0 0 320 420" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="320" height="420" fill="#eef4ed"/>
          <path d="M0 60 320 12 M-20 148 340 114 M0 245 320 210 M-10 320 330 310 M34 0 85 420 M145 0 180 420 M265 0 295 420" stroke="#fff" strokeWidth="16" fill="none"/>
          <path d="M-20 148 340 114 M0 245 320 210 M34 0 85 420 M265 0 295 420" stroke="#d0dadd" strokeWidth="2" fill="none"/>
          <path d="M0 370 Q95 295 140 335 T320 278" stroke="#b9e3ec" strokeWidth="32" fill="none"/>
          <path d="M15 390 Q90 310 140 335 T330 278" stroke="#95cbd9" strokeWidth="2" fill="none"/>
          <path d="M59 66 L92 119 160 133 125 210 220 242 258 315 176 367" fill="none" stroke="#b5cafa" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M59 66 L92 119 160 133 125 210 220 242 258 315 176 367" fill="none" stroke="#155be9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
          {([[59,66],[92,119],[160,133],[125,210],[220,242],[258,315],[176,367]] as [number,number][]).map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="13" fill="#1562f8" stroke="white" strokeWidth="3"/><text x={x} y={y+4} textAnchor="middle" fontSize="12" fontWeight="bold" fill="white">{i+1}</text></g>)}
          {([[215,77],[38,225],[263,177],[70,291]] as [number,number][]).map(([x,y],i)=><g key={i}><path d={`M${x} ${y+12}Q${x-17} ${y-5} ${x-11} ${y-15} A16 16 0 0 1 ${x+11} ${y-15} Q${x+17} ${y-5} ${x} ${y+12}Z`} fill={i%2 ? "#f1ad28" : "#14ac83"} stroke="#fff" strokeWidth="2"/><circle cx={x} cy={y-9} r="5" fill="white"/></g>)}
        </svg>
        <div className="absolute left-3 right-3 top-3 rounded-xl border border-slate-200 bg-white/95 p-3 text-[#0b1b39] shadow-lg"><div className="flex items-center justify-between"><div><p className="font-semibold">Today&apos;s route</p><p className="text-xs text-slate-500">7 practice visits planned</p></div><ArrowRight className="text-blue-600" size={18}/></div></div>
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl bg-white/95 p-3 text-xs font-semibold text-slate-700 shadow-lg"><span className="flex items-center gap-1"><MapPin size={14} className="text-emerald-600"/> Practice accounts</span><span className="flex items-center gap-1"><Route size={14} className="text-blue-600"/> Optimized stops</span></div>
      </div>
    </div>
  </div>;
}

export function MarketingHomepage() {
  return <main className="min-h-screen bg-[#050d27] text-white"><GoogleTagManager />
    <div className="bg-gradient-to-r from-[#164be0] to-[#0e71ff] px-4 py-2 text-center text-xs font-medium text-white sm:text-sm">Your territory. Your schedule. One smarter workday. <Link href="/signup" className="ml-2 underline underline-offset-4">Start a 14-day free trial <ArrowRight className="inline" size={13}/></Link></div>
    <div className="relative overflow-hidden bg-[radial-gradient(ellipse_at_75%_20%,#132960_0%,#07112e_42%,#040a20_85%)]">
      <header className="mx-auto flex max-w-7xl items-center justify-between border-b border-white/15 px-5 py-5 sm:px-9">
        <Link href="/" aria-label="RepPilot home" className="flex items-center gap-3 text-xl font-bold tracking-tight"><BrandLogo /></Link>
        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
          <a href="#features" className="hover:text-white">Features</a><a href="#how-it-works" className="hover:text-white">How it works</a><a href="#teams" className="hover:text-white">For teams</a><Link href="/roi" className="hover:text-white">ROI calculator</Link>
          <Link href="/login" className="hover:text-white">Sign in</Link>
          <ButtonLink href="/signup">Start free trial</ButtonLink>
        </nav>
        <details className="relative md:hidden"><summary aria-label="Open navigation menu" className="flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-white/20"><Menu size={22}/></summary><nav className="absolute right-0 top-12 z-40 flex w-56 flex-col gap-1 rounded-xl border border-blue-500/35 bg-[#0b1735] p-3 shadow-2xl"><a href="#features" className="rounded-lg px-4 py-3 hover:bg-white/10">Features</a><a href="#how-it-works" className="rounded-lg px-4 py-3 hover:bg-white/10">How it works</a><a href="#teams" className="rounded-lg px-4 py-3 hover:bg-white/10">For teams</a><Link href="/roi" className="rounded-lg px-4 py-3 hover:bg-white/10">ROI calculator</Link><Link href="/login" className="rounded-lg px-4 py-3 hover:bg-white/10">Sign in</Link><Link href="/signup" className="rounded-lg bg-blue-600 px-4 py-3 text-center font-semibold">Start free trial</Link></nav></details>
      </header>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-16 sm:px-9 lg:grid-cols-[1.04fr_.96fr] lg:gap-16 lg:py-28">
        <div className="relative z-10 max-w-2xl">
          <p className="mb-6 text-xs font-bold uppercase tracking-[.22em] text-[#62b3ff]">Field sales, without the busywork</p>
          <h1 className="text-[clamp(2.6rem,6vw,5.2rem)] font-extrabold leading-[1.07] tracking-[-.055em]">The field sales platform built for <span className="text-[#62a0ff]">how reps actually work.</span></h1>
          <p className="mt-7 max-w-xl text-base leading-8 text-[#bac8e1] sm:text-lg">Plan smarter routes. Map your healthcare accounts. Schedule lunch & learns, stay on top of follow-ups, and keep your team moving — all from one mobile-first workspace.</p>
          <div className="mt-9 flex flex-wrap gap-3"><ButtonLink href="/signup">Start 14-day free trial <ArrowRight size={17}/></ButtonLink><ButtonLink href="mailto:dathan@abagrowth.com?subject=RepPilot%20team%20demo" secondary>Get a demo</ButtonLink></div>
          <div className="mt-8 space-y-3">
            <p className="text-sm font-semibold text-blue-200">Now available on the App Store and Google Play</p>
            <div className="flex flex-wrap items-center gap-3">
              <a href="https://apps.apple.com/app/id6835507363" aria-label="Download RepPilot on the App Store" className="inline-flex rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="https://tools.applemediaservices.com/api/badges/download-on-the-app-store/black/en-us?size=250x83" alt="Download on the App Store" width={151} height={50} className="h-[50px] w-auto" />
              </a>
              <a href="https://play.google.com/store/apps/details?id=com.reppilot.routesandlunches" aria-label="Get RepPilot on Google Play" className="inline-flex rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-400">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png" alt="Get it on Google Play" width={169} height={65} className="h-[65px] w-auto" />
              </a>
            </div>
          </div>
          <a href="#how-it-works" className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-[#78baff] hover:text-white"><PlayCircle size={18}/> See how it works</a>
          <p className="mt-4 text-xs text-slate-400">No credit card required to start. Subscription terms are shown before purchase.</p>
        </div>
        <div className="relative z-10 mx-auto w-full max-w-md"><div className="absolute -inset-12 rounded-full bg-blue-700/20 blur-[90px]"/><MockRoute /></div>
      </section>
      <section id="teams" className="border-y border-white/10 bg-[#081532]/80 px-5 py-14 sm:px-9"><div className="mx-auto max-w-7xl"><p className="mb-2 text-center text-xs font-bold uppercase tracking-[.18em] text-blue-300">Designed for life in the field</p><h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">Built for healthcare sales reps and teams</h2><div className="mt-8 grid gap-4 md:grid-cols-3">{[{title:"For field reps",copy:"Know which practice to visit next and what to follow up on."},{title:"For sales managers",copy:"See planned activity and help your team stay coordinated."},{title:"For growing teams",copy:"Manage territories, accounts and office visits in one place."}].map(x=><div key={x.title} className="rounded-2xl border border-blue-400/20 bg-white/[.05] p-6"><CheckCircle2 className="mb-5 text-blue-400" size={25}/><h3 className="text-lg font-semibold">{x.title}</h3><p className="mt-3 text-sm leading-7 text-slate-300">{x.copy}</p></div>)}</div></div></section>
    </div>
    <section id="features" className="bg-[#f2f6ff] px-5 py-20 text-[#0b1937] sm:px-9"><div className="mx-auto max-w-6xl"><p className="mb-3 text-xs font-bold uppercase tracking-[.2em] text-blue-700">One place for your field day</p><h2 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Field sales is hard. <span className="text-blue-600">RepPilot makes it easier.</span></h2><p className="mt-5 max-w-2xl leading-8 text-slate-600">Less hopping between maps, spreadsheets and calendars. More time building relationships with the offices you serve.</p><div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{quickFeatures.map(({icon:Icon,name})=><div key={name} className="flex min-h-24 items-center gap-3 rounded-xl border border-[#dfe7fb] bg-white p-5 font-semibold shadow-sm"><Icon size={23} className="shrink-0 text-blue-600"/>{name}</div>)}</div></div></section>
    <section id="how-it-works" className="bg-[#07112f] px-5 py-20 sm:px-9"><div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-2 lg:items-center"><div><p className="mb-3 text-xs font-bold uppercase tracking-[.2em] text-blue-400">From planning to follow-through</p><h2 className="text-4xl font-bold tracking-tight sm:text-5xl">Sell more. <span className="text-[#65a4ff]">Drive less.</span></h2><p className="mt-5 max-w-xl leading-8 text-slate-300">Put the workday in order, find the accounts that matter and make every office visit count.</p><div className="mt-8 space-y-3">{workflows.map(({icon:Icon,title,description})=><details key={title} className="group rounded-xl border border-blue-400/30 bg-[#0b1c42] p-4"><summary className="flex cursor-pointer list-none items-center gap-3 font-semibold"><Icon className="text-blue-400" size={20}/><span className="flex-1">{title}</span><ChevronDown size={18} className="transition group-open:rotate-180"/></summary><p className="mt-4 pl-8 text-sm leading-7 text-slate-300">{description}</p></details>)}</div></div><div className="rounded-[2rem] border border-blue-400/25 bg-gradient-to-b from-[#102753] to-[#07132e] p-7 shadow-2xl"><div className="flex items-center justify-between border-b border-white/10 pb-6"><div><p className="text-sm text-blue-300">A smarter day</p><h3 className="mt-1 text-2xl font-bold">Your field plan</h3></div><Compass className="text-blue-300" size={32}/></div><div className="mt-6 space-y-3">{[{n:"01",t:"Map your accounts",s:"Organize practices by territory"},{n:"02",t:"Plan a route",s:"Sequence the offices you want to visit"},{n:"03",t:"Check in",s:"Capture your visit and next steps"},{n:"04",t:"Follow through",s:"Keep reminders and meetings moving"}].map(step=><div key={step.n} className="flex gap-4 rounded-xl bg-white/5 p-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600/25 font-bold text-[#8bbbff]">{step.n}</span><div><p className="font-semibold">{step.t}</p><p className="mt-1 text-sm text-slate-300">{step.s}</p></div></div>)}</div></div></div></section>
    <section className="bg-[#f2f6ff] px-5 py-20 text-[#0b1937] sm:px-9"><div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[.85fr_1.15fr] lg:items-center"><div><p className="mb-3 text-xs font-bold uppercase tracking-[.2em] text-blue-700">Make the most of every meeting</p><h2 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Keep every conversation <span className="text-blue-600">moving forward.</span></h2><p className="mt-5 leading-8 text-slate-600">Keep visit context, key contacts and follow-up actions organized so your next conversation starts in the right place.</p><div className="mt-7 space-y-3"><div className="flex items-center gap-3 font-medium"><ClipboardList size={20} className="text-blue-600"/> Office visit notes</div><div className="flex items-center gap-3 font-medium"><Mail size={20} className="text-blue-600"/> Follow-up coordination</div><div className="flex items-center gap-3 font-medium"><Sparkles size={20} className="text-blue-600"/> AI-assisted daily briefings</div></div></div><div className="rounded-3xl border border-blue-100 bg-white p-6 shadow-[0_20px_80px_rgba(16,38,62,.1)] sm:p-8"><div className="mb-6 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-600">Illustrative account brief</p><h3 className="mt-2 text-xl font-bold">Rivermere Health Center</h3><p className="text-sm text-slate-500">Sample healthcare practice</p></div><span className="rounded-full bg-blue-50 p-3 text-blue-600"><Sparkles size={24}/></span></div><div className="grid gap-5 sm:grid-cols-2"><div className="rounded-xl bg-[#f2f6ff] p-5"><h4 className="font-semibold text-blue-700">Visit context</h4><p className="mt-2 text-sm leading-6 text-slate-600">Office is exploring new outreach partnerships. Bring a concise overview of your services.</p></div><div className="rounded-xl bg-[#f2f6ff] p-5"><h4 className="font-semibold text-blue-700">Suggested next step</h4><p className="mt-2 text-sm leading-6 text-slate-600">Confirm the decision-maker and schedule a brief follow-up meeting.</p></div><div className="rounded-xl border border-slate-100 p-5"><h4 className="flex items-center gap-2 font-semibold"><ClipboardList size={16} className="text-blue-600"/> Meeting notes</h4><p className="mt-2 text-sm leading-6 text-slate-600">Discussed practice priorities and next steps.</p></div><div className="rounded-xl border border-slate-100 p-5"><h4 className="flex items-center gap-2 font-semibold"><Clock3 size={16} className="text-blue-600"/> Follow-up</h4><p className="mt-2 text-sm leading-6 text-slate-600">Send requested information and check in next week.</p></div></div><p className="mt-5 text-xs text-slate-500">Example content for illustration only. Availability of AI features depends on configuration.</p></div></div></section>
    <section className="bg-[#081737] px-5 py-20 sm:px-9"><div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-2 md:items-center"><div><h2 className="text-4xl font-bold leading-tight tracking-tight">The whole team&apos;s activity, <span className="text-[#6aabff]">in clearer view.</span></h2><p className="mt-5 leading-8 text-slate-300">Bring visits, territory activity and follow-ups together so managers can support their teams without chasing scattered updates.</p><ButtonLink href="/signup">Explore RepPilot <ArrowRight size={17}/></ButtonLink></div><div className="rounded-2xl border border-blue-400/20 bg-[#0d2149] p-6"><div className="mb-5 flex items-center justify-between"><span className="font-semibold">Field activity overview</span><BarChart3 className="text-blue-400"/></div><div className="flex h-40 items-end gap-4 border-b border-white/20 pb-2">{[35,65,47,78,57,90,70].map((v,i)=><div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-[#1551d9] to-[#64b3ff]" style={{height:`${v}%`}}/>)}</div><p className="mt-4 flex items-center gap-2 text-xs text-slate-300"><Check className="text-emerald-400" size={16}/> Illustration, not real customer analytics</p></div></div></section>
    <section className="bg-gradient-to-r from-[#1132a2] via-[#1445d1] to-[#0875f7] px-5 py-20 text-center sm:px-9"><div className="mx-auto max-w-3xl"><Zap className="mx-auto mb-5 text-white" size={32}/><h2 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Ready to make every field day count?</h2><p className="mx-auto mt-5 max-w-xl leading-8 text-blue-100">Start your 14-day trial or talk with us about bringing RepPilot to your team.</p><div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/signup" className="inline-flex min-h-12 items-center rounded-xl bg-white px-6 py-3 font-bold text-[#123bba] hover:bg-blue-50">Start free trial</Link><ButtonLink href="mailto:dathan@abagrowth.com?subject=RepPilot%20team%20demo" secondary>Get a demo</ButtonLink></div></div></section>
    <footer className="bg-[#050c20] px-5 py-10 sm:px-9"><div className="mx-auto flex max-w-7xl flex-col justify-between gap-7 md:flex-row md:items-center"><div><p className="text-xl font-bold">RepPilot</p><p className="mt-2 text-sm text-slate-400">Built for teams that spend their days in the field.</p><p className="mt-2 text-xs text-slate-400">Apple and the Apple logo are trademarks of Apple Inc., registered in the U.S. and other countries. App Store is a service mark of Apple Inc. Google Play and the Google Play logo are trademarks of Google LLC.</p></div><nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-3 text-sm text-slate-300"><Link href="/login">Sign in</Link><Link href="/signup">Start free trial</Link><Link href="/roi">ROI calculator</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/support">Support</Link></nav></div></footer>
  </main>;
}
