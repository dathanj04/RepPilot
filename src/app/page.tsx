import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { MarketingHomepage } from "@/components/marketing/marketing-homepage";

export const instant = false;
export const metadata = {
  title: "RepPilot | Field Sales Routes, Accounts & Lunch Scheduling",
  description: "Plan smarter field sales routes, manage healthcare practice accounts, schedule lunch & learns and track follow-ups with RepPilot.",
};

export default async function Home() {
  await connection();
  const [session, requestHeaders] = await Promise.all([getSession(), headers()]);
  if (session.userId) {
    redirect(session.roleKey === "PLATFORM_ADMIN" ? "/platform" : "/today");
  }
  // Installed Capacitor apps should retain their familiar sign-in flow rather than
  // displaying the new public website marketing experience.
  const userAgent = requestHeaders.get("user-agent") ?? "";
  if (userAgent.includes("RepPilotNative/")) {
    redirect("/login");
  }
  return <MarketingHomepage />;
}
