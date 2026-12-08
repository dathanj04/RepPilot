import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { MarketingHomepage } from "@/components/marketing/marketing-homepage";
export const instant = false;
export const metadata = { title: "RepPilot | Field Sales Routes, Accounts & Lunch Scheduling", description: "Plan smarter field sales routes, manage healthcare accounts, schedule lunch & learns and track follow-ups." };
export default async function Home() {
  const requestHeaders = await headers();
  if ((requestHeaders.get("user-agent") ?? "").includes("RepPilotNative/")) redirect("/login");
  return <MarketingHomepage />;
}
