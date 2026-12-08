import Link from "next/link";
import { PublicPage } from "@/components/legal/public-page";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/legal";

export const metadata = { title: "Request personal data deletion" };
const requestUrl = SUPPORT_MAILTO + "?subject=" + encodeURIComponent("RepPilot partial data deletion request") + "&body=" + encodeURIComponent("Account email:\nOrganization name:\nData I want deleted:\nPlease keep my RepPilot account active.");

export default function DeleteDataPage() {
  return <PublicPage title="Request deletion of your RepPilot data">
    <p>You can request deletion of specific personal data without deleting your RepPilot account, including after uninstalling the app.</p>
    <a href={requestUrl} className="inline-flex min-h-12 items-center rounded-xl bg-[#10263E] px-5 font-semibold text-white">Email a data deletion request</a>
    <section className="space-y-2"><h2 className="text-xl font-semibold">How to request deletion</h2><p>Email <a className="underline" href={requestUrl}>{SUPPORT_EMAIL}</a> with the subject “RepPilot partial data deletion request.” Include your account email, organization name and the categories of data you want removed. Do not send passwords, payment details or patient information.</p><p>We verify account ownership before processing your request and confirm the outcome by email. Your account remains active unless you separately request account deletion.</p></section>
    <section className="space-y-2"><h2 className="text-xl font-semibold">Data you can request to remove</h2><p>Examples include optional profile details such as phone number and job title, saved personal preferences, location information linked to your activity, AI interaction records and calendar connection information. We assess requests for other personal data individually.</p></section>
    <section className="space-y-2"><h2 className="text-xl font-semibold">Data that may be retained</h2><p>Information necessary for your active account, security, legal obligations, billing, or legitimate organization business records may need to be retained. Records involving other organization members or external providers may require additional review. We will explain what can be removed, what must be retained and the applicable timeframe in our response.</p></section>
    <p>To remove your entire account instead, use the <Link href="/delete-account" className="underline">account deletion page</Link>. See our <Link href="/privacy" className="underline">privacy policy</Link> for more details.</p>
  </PublicPage>;
}
