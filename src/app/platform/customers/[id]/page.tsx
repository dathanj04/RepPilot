import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth";
import { customerDirectory } from "@/lib/platform/customer-directory";

export const instant = false;

export default async function CustomerPage({params}: {params: Promise<{id:string}>}) {
  await connection();
  await requirePlatformAdmin();
  const {id} = await params;
  const row = (await customerDirectory()).find(r=>r.id===id);
  if (!row) notFound();
  const fields = [["Username",row.username],["Organization",row.organization],["Role",row.role],["Subscription tier",row.tier],["Recorded subscription status",row.recordedStatus],["Billing category",row.billing],["Listed monthly price (not verified revenue)",row.listedPrice===null?"Unknown":(row.listedPrice/100).toFixed(2)+" USD"],["Signup date (UTC)",row.signedUp.toISOString()],["Last recorded login (UTC)",row.lastLogin?.toISOString()??"Not recorded"]];
  return <main className="mx-auto max-w-3xl p-6"><Link href="/platform/customers" className="underline">Back to customers</Link><h1 className="my-5 text-2xl font-semibold">{row.name}</h1><dl className="divide-y rounded-xl bg-white p-5 ring-1 ring-slate-200">{fields.map(([label,value])=><div key={label} className="grid gap-1 py-3 sm:grid-cols-2"><dt className="text-sm text-slate-600">{label}</dt><dd className="break-all font-medium">{value}</dd></div>)}</dl></main>;
}
