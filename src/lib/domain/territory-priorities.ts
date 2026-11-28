import { effectiveVisitFrequency } from "./visit-frequency";
import { recommendVisitNextAction } from "./visit-next-action";

type Account = { id: string; name: string; lastVisitAt: Date | null; visitFrequencyDays?: number | null };
type Task = { accountId: string | null; title: string; dueDate: Date | null };
type Lunch = { accountId: string; slotStartsAt: Date; status: string };

/** Only pass active, accessible accounts and the signed-in rep's open tasks and lunches. */
export function territoryPriorities(accounts: Account[], tasks: Task[], lunches: Lunch[], now: Date, staleDays: number) {
  const taskMap = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!task.accountId || !task.title.trim()) continue;
    const group = taskMap.get(task.accountId) ?? [];
    group.push(task);
    taskMap.set(task.accountId, group);
  }
  const lunchMap = new Map<string, Lunch>();
  for (const lunch of lunches) {
    if (!["SCHEDULED", "CONFIRMED"].includes(lunch.status) || lunch.slotStartsAt <= now) continue;
    const previous = lunchMap.get(lunch.accountId);
    if (!previous || lunch.slotStartsAt < previous.slotStartsAt) lunchMap.set(lunch.accountId, lunch);
  }
  return accounts.flatMap(account => {
    const interval = effectiveVisitFrequency(account.visitFrequencyDays, staleDays);
    const cutoff = now.getTime() - interval * 86400000;
    const open = taskMap.get(account.id) ?? [];
    const lunch = lunchMap.get(account.id);
    const action = recommendVisitNextAction({ now, staleDays: interval, lastVisitAt: account.lastVisitAt, tasks: open,
      upcomingLunch: lunch ? { startsAt: lunch.slotStartsAt, status: lunch.status } : null });
    const due = open.reduce((earliest, task) => Math.min(earliest, task.dueDate?.getTime() ?? Infinity), Infinity);
    const overdue = due < now.getTime();
    const soon = due <= now.getTime() + 2 * 86400000;
    const upcoming = action.evidence.includes("upcoming_lunch");
    const stale = account.lastVisitAt !== null && account.lastVisitAt.getTime() <= cutoff;
    const rank = overdue ? 0 : soon ? 1 : upcoming ? 2 : open.length ? 3 : stale ? 4 : !account.lastVisitAt ? 5 : 6;
    if (rank === 6) return [];
    const reason = rank === 4 ? `Last recorded visit is due for review under the ${interval}-day visit interval.` : action.reason;
    const heading = rank === 4 ? "Review this account for a return visit" : action.heading;
    const detail = rank === 4 ? "Consider adding this practice to a future route." : action.detail;
    const order = rank <= 1 || rank === 3 ? due : rank === 2 ? lunch!.slotStartsAt.getTime() : account.lastVisitAt ? account.lastVisitAt.getTime() + interval * 86400000 : Infinity;
    return [{ id: account.id, name: account.name, heading, detail, reason, rank, order }];
  }).sort((a,b) => a.rank-b.rank || (a.order === b.order ? 0 : a.order < b.order ? -1 : 1) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)).slice(0, 5);
}
