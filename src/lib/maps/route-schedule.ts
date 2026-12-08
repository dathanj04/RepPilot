export type ScheduleStop = { accountId: string };
export type ScheduleLeg = { durationSeconds: number };

function clockMinutes(value: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hours, minutes] = value.split(":").map(Number);
  return hours! * 60 + minutes!;
}

export function buildRouteSchedule(input: {
  stops: ScheduleStop[];
  legs: ScheduleLeg[];
  hasOrigin: boolean;
  hasDestination?: boolean;
  start: string;
  end: string;
  defaultMinutes: number;
  visitMinutes: Record<string, number>;
}) {
  const start = clockMinutes(input.start);
  const end = clockMinutes(input.end);
  if (start == null || end == null || end <= start || !input.stops.length) return null;
  if (input.legs.length !== input.stops.length - (input.hasOrigin ? 0 : 1) + (input.hasDestination ? 1 : 0)) return null;
  if (input.legs.some(leg => !Number.isFinite(leg.durationSeconds) || leg.durationSeconds < 0)) return null;
  let cursor = start;
  const visits = input.stops.map((stop, index) => {
    const leg = input.legs[index - (input.hasOrigin ? 0 : 1)];
    cursor += leg ? Math.ceil(leg.durationSeconds / 60) : 0;
    const arrival = cursor;
    const minutes = input.visitMinutes[stop.accountId] ?? input.defaultMinutes;
    cursor += Number.isFinite(minutes) ? Math.max(1, Math.min(240, Math.round(minutes))) : 15;
    return { accountId: stop.accountId, arrival, departure: cursor };
  });
  if (input.hasDestination) cursor += Math.ceil(input.legs[input.legs.length - 1]!.durationSeconds / 60);
  return { visits, finish: cursor, overrun: Math.max(0, cursor - end), workingMinutes: end - start };
}

export function formatScheduleTime(minutes: number) {
  const day = Math.floor(minutes / 1440);
  const normalized = minutes % 1440;
  const hour = Math.floor(normalized / 60);
  return (hour % 12 || 12) + ":" + String(normalized % 60).padStart(2, "0") + (hour < 12 ? " AM" : " PM") + (day ? " (+" + day + " day)" : "");
}
