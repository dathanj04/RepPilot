import { connection } from "next/server";
import { requirePlatformAdmin } from "@/lib/auth";
import { customerDirectory } from "@/lib/platform/customer-directory";
import { csvCell } from "@/lib/platform/customer-status";
export async function GET() {
  await connection();
  await requirePlatformAdmin();
  const rows=await customerDirectory();
  const headers=["Customer name","Username","Organization","Role","Tier","Recorded subscription status","Billing category","Listed monthly price USD","Signup UTC","Last recorded login UTC"];
  const data=[headers,...rows.map(r=>[r.name,r.username,r.organization,r.role,r.tier,r.recordedStatus,r.billing,r.listedPrice===null?null:r.listedPrice/100,r.signedUp.toISOString(),r.lastLogin?.toISOString()??"Not recorded"])];
  return new Response("\uFEFF"+data.map(row=>row.map(csvCell).join(",")).join("\r\n"),{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":'attachment; filename="reppilot-customers.csv"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
