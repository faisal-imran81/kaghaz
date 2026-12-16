/**
 * Calendar files (RFC 5545) for due dates, so a bill shows up in Google
 * Calendar, Apple Calendar or Outlook with a reminder before the last day.
 *
 * Every event is a whole day: a bill is due on a date, not at an hour.
 */

export type CalendarEvent = {
  /** Stable across downloads, so importing again updates the event. */
  uid: string;
  /** YYYY-MM-DD. */
  date: string;
  title: string;
  description?: string;
  url?: string;
};

export type Calendar = {
  name: string;
  events: CalendarEvent[];
  /** When the file was made. Fixed in tests. */
  now?: Date;
};

/** Reminders, counted from the start of the day: 9 am two days before, and 9 am on the day. */
const ALARMS = [
  { trigger: "-P1DT15H", when: "in two days" },
  { trigger: "PT9H", when: "today" },
];

export function buildCalendar({ name, events, now = new Date() }: Calendar): string {
  const stamp = utcStamp(now);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kaghaz//Due dates//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    "X-WR-TIMEZONE:Asia/Karachi",
  ];

  for (const event of events) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date)) continue;
    const start = event.date.replaceAll("-", "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${escapeText(event.uid)}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${nextDay(event.date)}`,
      `SUMMARY:${escapeText(event.title)}`,
    );
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    if (event.url) lines.push(`URL:${event.url}`);
    lines.push("TRANSP:TRANSPARENT");
    for (const alarm of ALARMS) {
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `TRIGGER:${alarm.trigger}`,
        `DESCRIPTION:${escapeText(`${event.title}, ${alarm.when}`)}`,
        "END:VALARM",
      );
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Commas, semicolons, backslashes and line breaks are special in text values. */
export function escapeText(text: string) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/[,;]/g, (match) => `\\${match}`);
}

/** Lines longer than 75 bytes continue on the next line after a space. */
export function fold(line: string) {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    // The first line holds 75 bytes; each next one 74, after its leading space.
    if (size + bytes > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function utcStamp(date: Date) {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

function nextDay(date: string) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10).replaceAll("-", "");
}
