/**
 * RFC 5545 calendar export for an approved RepPilot educational lunch.
 * Manual download only: this does not create or update Google/Outlook events.
 */
export type CalendarLunch = {
  id: string;
  officeName: string;
  purpose: string;
  startsAt: Date;
  endsAt: Date;
  updatedAt: Date;
  location: string;
  attendeeCount: number;
  confirmed: boolean;
};

function escapeIcs(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function utcStamp(date: Date) {
  if (!Number.isFinite(date.getTime())) throw new Error("Invalid calendar date");
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const character of line) {
    const length = encoder.encode(character).length;
    if (bytes + length > 75 && current) {
      parts.push(current);
      current = " ";
      bytes = 1;
    }
    current += character;
    bytes += length;
  }
  parts.push(current);
  return parts.join("\r\n");
}

export function createLunchCalendarIcs(lunch: CalendarLunch): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(lunch.id)) throw new Error("Invalid lunch identifier");
  if (lunch.endsAt <= lunch.startsAt) throw new Error("Calendar end must be after start");
  const description = [
    lunch.purpose,
    "RepPilot educational lunch",
    `Attendees: ${lunch.attendeeCount}`,
    lunch.confirmed ? "Confirmed by the office" : "Approved by the representative; office confirmation pending",
  ].join("\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RepPilot//Educational Lunches//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${lunch.id}@reppilot.app`,
    `DTSTAMP:${utcStamp(lunch.updatedAt)}`,
    `DTSTART:${utcStamp(lunch.startsAt)}`,
    `DTEND:${utcStamp(lunch.endsAt)}`,
    `SUMMARY:${escapeIcs(`Educational lunch - ${lunch.officeName}`)}`,
    `DESCRIPTION:${escapeIcs(description)}`,
    `LOCATION:${escapeIcs(lunch.location)}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
