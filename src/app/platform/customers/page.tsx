import Link from "next/link";
import { connection } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth";
import { customerDirectory } from "@/lib/platform/customer-directory";

export const instant = false;

export default async function CustomersPage() {
  await connection();
  await requirePlatformAdmin();
  const rows = await customerDirectory();
  return <main className="mx-auto max-w-7xl p-6">
    <Link href="/platform" className="underline">Back to platform overview</Link>
    <div className="my-5 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Customer directory</h1><Link href="/platform/customers/export" prefetch={false} download className="rounded-xl bg-[#10263E] px-4 py-3 text-white">Download Excel-compatible CSV</Link></div>
    <p className="mb-4 text-sm text-slate-600">One row per customer workspace membership. Known automated QA mailbox accounts, demo organizations and platform administrators are excluded. Subscription status is recorded locally, not verified with Stripe. Dates are UTC. Unrecorded sign-ins are not evidence that a customer has never signed in.</p>
    <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200"><table className="w-full text-left text-sm"><thead><tr>{["Customer / username","Organization","Tier","Billing status","Signed up","Last recorded login"].map(h=><th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t border-slate-200"><td className="p-3"><Link className="font-semibold underline" href={"/platform/customers/"+r.id}>{r.name}</Link><p className="text-slate-600">{r.username}</p></td><td className="p-3">{r.organization}</td><td className="p-3">{r.tier}</td><td className="p-3">{r.billing}</td><td className="p-3">{r.signedUp.toISOString().slice(0,10)}</td><td className="p-3">{r.lastLogin?.toISOString().slice(0,16).replace("T"," ") ?? "Not recorded"}</td></tr>)}</tbody></table>{!rows.length && <p className="p-4">No customer accounts found.</p>}</div>
  </main>;
}
