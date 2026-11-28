/**
 * Evidence-led visit recommendations. These are rules over RepPilot records,
 * not predictions of customer intent or fabricated CRM signals.
 */
export type VisitNextActionInput = {
  now: Date;
  staleDays?: number;
  lastVisitAt: Date | null;
  tasks: Array<{ title: string; dueDate: Date | null }>;
  upcomingLunch: { startsAt: Date; status: string } | null;
};

export type VisitNextAction = {
  heading: string;
  detail: string;
  reason: string;
  evidence: Array<"open_tasks" | "last_visit" | "upcoming_lunch">;
  urgency: "high" | "normal" | "low";
};

function wholeDays(from: Date, to: Date) {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 86_400_000));
}

export function recommendVisitNextAction(input: VisitNextActionInput): VisitNextAction {
  const tasks = input.tasks
    .filter(task => task.title.trim())
    .sort((a, b) => (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity));
  const overdue = tasks.find(task => task.dueDate && task.dueDate.getTime() < input.now.getTime());
  if (overdue) {
    return {
      heading: "Complete an overdue follow-up",
      detail: overdue.title.trim(),
      reason: "An open follow-up is past its recorded due date.",
      evidence: ["open_tasks"],
      urgency: "high",
    };
  }

  const soon = tasks.find(task => task.dueDate && task.dueDate.getTime() <= input.now.getTime() + 2 * 86_400_000);
  if (soon) {
    return {
      heading: "Prepare the next follow-up",
      detail: soon.title.trim(),
      reason: "An open follow-up is due within the next two days.",
      evidence: ["open_tasks"],
      urgency: "normal",
    };
  }

  const lunch = input.upcomingLunch;
  if (lunch && ["SCHEDULED", "CONFIRMED"].includes(lunch.status) &&
      lunch.startsAt.getTime() > input.now.getTime() &&
      lunch.startsAt.getTime() <= input.now.getTime() + 7 * 86_400_000) {
    return {
      heading: "Prepare for the upcoming lunch",
      detail: "Review the office details, attendees, and the educational purpose before the scheduled meeting.",
      reason: "An approved lunch is on your calendar within seven days.",
      evidence: ["upcoming_lunch"],
      urgency: "normal",
    };
  }

  if (tasks.length > 0) {
    return {
      heading: "Review an open follow-up",
      detail: tasks[0].title.trim(),
      reason: "This account has an open task without an immediate deadline.",
      evidence: ["open_tasks"],
      urgency: "normal",
    };
  }

  if (input.lastVisitAt) {
    const elapsed = wholeDays(input.lastVisitAt, input.now);
    if (elapsed >= (input.staleDays ?? 30)) {
      return {
        heading: "Review this account for a return visit",
        detail: "Check whether another practice visit would support your outreach plan.",
        reason: `The last recorded visit was ${elapsed} days ago. This is a review prompt, not a prediction of interest.`,
        evidence: ["last_visit"],
        urgency: "low",
      };
    }
    return {
      heading: "Review your previous visit",
      detail: "Use the recorded visit history to determine whether a new follow-up is appropriate.",
      reason: "No open follow-up tasks or upcoming lunches were found for this account.",
      evidence: ["last_visit"],
      urgency: "low",
    };
  }

  return {
    heading: "Plan an introductory visit",
    detail: "Review the practice profile and decide whether it belongs in your next territory route.",
    reason: "No recorded visits, open follow-ups, or upcoming lunches are available for this account.",
    evidence: [],
    urgency: "low",
  };
}
