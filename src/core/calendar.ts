import type { Reminder } from './events.ts';

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const safe = (text: string) =>
  text
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll(/\r?\n/g, '\\n');

/** Lines of a calendar file may hold 75 bytes. Longer ones go on in the next line. */
const fold = (line: string): string => {
  const out: string[] = [];
  let part = '';
  let size = 0;
  for (const sign of line) {
    const bytes = new TextEncoder().encode(sign).length;
    if (size + bytes > 73) {
      out.push(part);
      part = ' ';
      size = 1;
    }
    part += sign;
    size += bytes;
  }
  return [...out, part].join('\r\n');
};

/** The reminders as a file for the calendar of the phone, which can also ring with the app closed. */
export const makeCalendar = (
  reminders: readonly Reminder[],
  label: (r: Reminder) => string,
  now = new Date(),
): string => {
  const stamp = now.toISOString().replaceAll(/[-:]|\.\d+/g, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kithlight//Reminders//EN',
    'CALSCALE:GREGORIAN',
  ];
  for (const reminder of reminders)
    for (const time of reminder.times) {
      const once = reminder.kind === 'appointment' && reminder.date;
      const day = (once || reminder.from).replaceAll('-', '');
      const days = reminder.days.map((d) => DAYS[d]).join(',');
      lines.push(
        'BEGIN:VEVENT',
        `UID:${reminder.id}-${time.replace(':', '')}@kithlight`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${day}T${time.replace(':', '')}00`,
        'DURATION:PT10M',
        ...(once ? [] : [`RRULE:FREQ=${days ? `WEEKLY;BYDAY=${days}` : 'DAILY'}`]),
        `SUMMARY:${safe(label(reminder))}`,
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${safe(label(reminder))}`,
        `TRIGGER:${once ? '-PT2H' : 'PT0M'}`,
        'END:VALARM',
        'END:VEVENT',
      );
    }
  return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
};
