import { formatWhen } from "../format";
import type { ReminderKind } from "../domain/reminders";

export function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function shell(input: { title: string; preheader: string; body: string }) {
  return `<!doctype html>
<html>
<body style="margin:0;padding:0;background:#F5F7FA;font-family:Arial,Helvetica,sans-serif;color:#14243A;">
  <div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(input.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F7FA;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#10263E;padding:20px 24px;color:#ffffff;font-size:18px;font-weight:700;">RepPilot AI</td></tr>
        <tr><td style="padding:24px;">
          <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">${escapeHtml(input.title)}</h1>
          ${input.body}
        </td></tr>
      </table>
      <p style="max-width:560px;color:#66758B;font-size:12px;line-height:1.5;">This message is about a scheduled educational lunch. It is not a marketing list. Reply to your representative if you need a change.</p>
    </td></tr>
  </table>
</body>
</html>`;
}

function button(href: string, label: string) {
  return `<p style="margin:20px 0;"><a href="${escapeHtml(href)}" style="background:#19B78A;color:#06281f;text-decoration:none;padding:12px 18px;border-radius:10px;display:inline-block;font-weight:700;">${escapeHtml(label)}</a></p>`;
}

export function renderReminderEmail(input: {
  kind: ReminderKind;
  officeName: string;
  repName: string;
  organizationName: string;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
  attendees: number;
  confirmUrl?: string;
}) {
  const when = formatWhen(input.startsAt, input.timeZone);
  const until = formatWhen(input.endsAt, input.timeZone).split("·")[1]?.trim() ?? "";
  if (input.kind === "SEVEN_DAY") {
    const text = `Hi ${input.officeName},\n\nWe're looking forward to our upcoming educational lunch.\n\n${when}${until ? ` – ${until}` : ""}\nExpected attendees: ${input.attendees}\nRepresentative: ${input.repName}\n\nNo action is required.\n\nThank you,\n${input.repName}\n${input.organizationName}`;
    return {
      subject: `Upcoming educational lunch — ${input.officeName}`,
      text,
      html: shell({
        title: "Your educational lunch is on the calendar",
        preheader: `${input.officeName} · ${when}`,
        body: `<p>Hi ${escapeHtml(input.officeName)},</p><p>We're looking forward to our upcoming educational lunch.</p><p><strong>${when}</strong><br/>Expected attendees: ${input.attendees}<br/>Representative: ${escapeHtml(input.repName)}</p><p>No action is required. This is a reminder only.</p><p>Thank you,<br/>${escapeHtml(input.repName)}<br/>${escapeHtml(input.organizationName)}</p>`,
      }),
    };
  }
  if (input.kind === "TWENTY_FOUR_HOUR" || input.kind === "DELIVERY_DAY") {
    const delivery = input.kind === "DELIVERY_DAY";
    const text = delivery
      ? `Hi ${input.officeName},\n\nToday is the educational lunch with ${input.repName}.\n\n${when}\nExpected attendees: ${input.attendees}\n\nPlease reconfirm the headcount and any delivery instructions with ${input.repName}. RepPilot does not track a driver.\n\nThank you,\n${input.repName}\n${input.organizationName}`
      : `Hi ${input.officeName},\n\nYour educational lunch is tomorrow.\n\n${when}\nExpected attendees: ${input.attendees}\nRepresentative: ${input.repName}\n\nPlease reconfirm attendance. This reminder does not place a catering order.\n\nThank you,\n${input.repName}\n${input.organizationName}`;
    return {
      subject: delivery ? `Educational lunch today — ${input.officeName}` : `Educational lunch tomorrow — ${input.officeName}`,
      text,
      html: shell({
        title: delivery ? "Your educational lunch is today" : "Your educational lunch is tomorrow",
        preheader: `${input.officeName} · ${when}`,
        body: `<p>Hi ${escapeHtml(input.officeName)},</p><p>${delivery ? `Today is the educational lunch with ${escapeHtml(input.repName)}.` : "Your educational lunch is tomorrow."}</p><p><strong>${when}</strong><br/>Expected attendees: ${input.attendees}<br/>Representative: ${escapeHtml(input.repName)}</p><p>${delivery ? "Please reconfirm the headcount and any delivery instructions with your representative. RepPilot does not track a driver." : "Please reconfirm attendance. This reminder does not place a catering order."}</p><p>Thank you,<br/>${escapeHtml(input.repName)}<br/>${escapeHtml(input.organizationName)}</p>`,
      }),
    };
  }
  if (input.kind === "NONRESPONSE_24H") {
    const text = `${input.officeName} has not confirmed the educational lunch scheduled ${when}. The appointment was not canceled.`;
    return {
      subject: `Lunch still unconfirmed — ${input.officeName}`,
      text,
      html: shell({
        title: "No confirmation yet",
        preheader: text,
        body: `<p>${escapeHtml(text)}</p><p>The office did not receive a rejection, and the lunch remains on your calendar until you change it.</p>`,
      }),
    };
  }
  const confirm = input.confirmUrl ?? "";
  const text = `Hi ${input.officeName},\n\nPlease confirm your educational lunch.\n\n${when}\nExpected attendees: ${input.attendees}\nRepresentative: ${input.repName}\n\nConfirm: ${confirm}\n\nThank you,\n${input.repName}\n${input.organizationName}`;
  return {
    subject: `Please confirm your educational lunch — ${input.officeName}`,
    text,
    html: shell({
      title: "Please confirm your upcoming lunch",
      preheader: `${input.officeName} · ${when}`,
      body: `<p>Hi ${escapeHtml(input.officeName)},</p><p>We're looking forward to our upcoming educational lunch.</p><p><strong>${when}</strong><br/>Expected attendees: ${input.attendees}</p><p>Please confirm your office is ready.</p>${confirm ? button(confirm, "Confirm Lunch") : ""}<p>Need to make a change? Use the confirmation page to request a different arrangement, or contact ${escapeHtml(input.repName)}.</p><p>Thank you,<br/>${escapeHtml(input.repName)}<br/>${escapeHtml(input.organizationName)}</p>`,
    }),
  };
}

export function renderInvitationEmail(input: {
  officeName: string;
  repName: string;
  organizationName: string;
  purpose: string;
  url: string;
}) {
  const text = `Hi ${input.officeName},\n\n${input.repName} from ${input.organizationName} invited you to choose a time for an educational lunch.\n\n${input.purpose}\n\nView offered times: ${input.url}\n\nThis link only includes times ${input.repName} already approved.`;
  return {
    subject: `Choose a time for an educational lunch — ${input.officeName}`,
    text,
    html: shell({
      title: "Choose an offered time",
      preheader: `${input.repName} invited ${input.officeName}`,
      body: `<p>Hi ${escapeHtml(input.officeName)},</p><p>${escapeHtml(input.repName)} from ${escapeHtml(input.organizationName)} invited your office to choose a time.</p><p>${escapeHtml(input.purpose)}</p>${button(input.url, "View offered times")}<p>This link only includes times your representative already approved. It cannot be used to book a different day.</p>`,
    }),
  };
}

export function renderFounderWelcomeEmail(name: string) {
  const first = name.trim().split(/\s+/)[0]?.slice(0, 80) || "there";
  const paragraphs = [
    `Hi ${first},`,
    "I'm Dathan Johnson, the founder of RepPilot. Thank you for signing up!",
    "I built RepPilot because I've spent years in healthcare business development and know how challenging it can be to manage territories, plan routes, and keep up with provider relationships.",
    "I'd love to hear what you're hoping to accomplish with RepPilot. If you need help getting started, or have an idea for how we can make the platform better, just reply to this email. I'd be happy to connect personally.",
    "Thanks for giving RepPilot a try.",
    "Dathan Johnson\nFounder, RepPilot\ninfo@reppilot.app\nhttps://reppilot.app",
  ];
  return {
    subject: "A personal welcome from RepPilot’s founder",
    text: paragraphs.join("\n\n"),
    html: paragraphs.map(p => "<p>" + escapeHtml(p).replaceAll("\n", "<br/>") + "</p>").join(""),
  };
}

export function renderFounderFollowupEmail(name: string, day: 3 | 7 | 12 | 14, outcome?: "paid" | "expired") {
  const first = name.trim().split(/\s+/)[0]?.slice(0, 80) || "there";
  const messages = {
    3: { subject: "How’s RepPilot working for you so far?", body: "I wanted to check in and see how your experience with RepPilot is going.\n\nIf you haven't already, try adding or importing your referral accounts, building your first driving route, and documenting your next office visit.\n\nIs there anything preventing you from getting started? Just reply to this email. I'd be happy to personally walk you through the platform." },
    7: { subject: "Are you getting the most out of RepPilot?", body: "RepPilot brings territory mapping, route optimization, provider relationship management, office check-ins, and follow-up tracking into one platform.\n\nI'd love to know which features you've found most valuable and what else you'd like to see. If you're interested in a personal 15-minute walkthrough, reply to this email and we'll find a time." },
    12: { subject: "Before your RepPilot trial ends…", body: "Your RepPilot trial is approaching its end, and I wanted to personally reach out before you make a decision about continuing.\n\nHas RepPilot helped simplify your workday? Is there anything missing that would make it more valuable to you?\n\nIf you have any questions or would like a personal walkthrough, simply reply." },
    14: outcome === "paid" ? { subject: "Thank you for becoming a RepPilot customer!", body: "I wanted to personally thank you for becoming a RepPilot customer. Your support means a great deal to me as a founder.\n\nPlease don't hesitate to reach out if you need assistance, have feature requests, or want to share feedback." } : { subject: "Thank you for giving RepPilot a try", body: "Thank you for taking the time to experience RepPilot. If you decided not to continue, I'd genuinely appreciate knowing why. Was it pricing, missing functionality, ease of use, or simply not the right time?\n\nYour feedback helps shape what we build next." },
  };
  const message = messages[day];
  const text = `Hi ${first},\n\n${message.body}\n\nDathan Johnson\nFounder | RepPilot\ninfo@reppilot.app\n\nManage email preferences in your RepPilot account.`;
  return { subject: message.subject, text, html: text.split("\n\n").map(p => "<p>" + escapeHtml(p).replaceAll("\n", "<br/>") + "</p>").join("") };
}
