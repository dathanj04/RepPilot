export const LOGIN_EVENT = "auth.login.success";
export function selectLoginMembership<T extends { role: { key: string } }>(memberships: T[]): T | undefined {
  return memberships.find(m => m.role.key === "PLATFORM_ADMIN") ?? memberships[0];
}
export function loginWindows(now: Date) {
  const today = new Date(now);
  today.setUTCHours(0, 0, 0, 0);
  return { today, week: new Date(now.getTime() - 7 * 86400000), month: new Date(now.getTime() - 30 * 86400000) };
}
