export interface CalendarEventInput {
  id?: string;
  title: string;
  description?: string;
  venue?: string;
  category?: string;
  start_time?: string | Date;
  end_time?: string | Date;
}

export function getGoogleCalendarUrl(
  input: CalendarEventInput | string,
  desc?: string,
  venue?: string,
  start?: string | Date,
  end?: string | Date
): string {
  let title = '';
  let description = '';
  let location = '';
  let startTime: Date = new Date();
  let endTime: Date = new Date(Date.now() + 7200000);

  if (typeof input === 'object' && input !== null) {
    title = input.title;
    description = input.description || '';
    location = input.venue || '';
    if (input.start_time) startTime = new Date(input.start_time);
    if (input.end_time) endTime = new Date(input.end_time);
  } else {
    title = String(input);
    description = desc || '';
    location = venue || '';
    if (start) startTime = new Date(start);
    if (end) endTime = new Date(end);
  }

  const startFormatted = startTime.toISOString().replace(/-|:|\.\d\d\d/g, '');
  const endFormatted = endTime.toISOString().replace(/-|:|\.\d\d\d/g, '');

  const titleEnc = encodeURIComponent(title);
  const detailsEnc = encodeURIComponent(
    `${description}\n\nVenue: ${location}\nOrganized by JNNCE CSE Department (COSMOS)`
  );
  const locEnc = encodeURIComponent(location);

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${titleEnc}&dates=${startFormatted}/${endFormatted}&details=${detailsEnc}&location=${locEnc}`;
}

export function downloadICSFile(
  input: CalendarEventInput | string,
  desc?: string,
  venue?: string,
  start?: string | Date,
  end?: string | Date
): void {
  let id = `evt-${Date.now()}`;
  let title = '';
  let description = '';
  let location = '';
  let startTime: Date = new Date();
  let endTime: Date = new Date(Date.now() + 7200000);

  if (typeof input === 'object' && input !== null) {
    id = input.id || id;
    title = input.title;
    description = input.description || '';
    location = input.venue || '';
    if (input.start_time) startTime = new Date(input.start_time);
    if (input.end_time) endTime = new Date(input.end_time);
  } else {
    title = String(input);
    description = desc || '';
    location = venue || '';
    if (start) startTime = new Date(start);
    if (end) endTime = new Date(end);
  }

  const formatICSDate = (date: Date) =>
    date.toISOString().replace(/-|:|\.\d\d\d/g, '');

  const startFormatted = formatICSDate(startTime);
  const endFormatted = formatICSDate(endTime);
  const nowFormatted = formatICSDate(new Date());

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JNNCE CSE//COSMOSPHERE Event Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:csm-${id}@jnnce.ac.in`,
    `DTSTAMP:${nowFormatted}`,
    `DTSTART:${startFormatted}`,
    `DTEND:${endFormatted}`,
    `SUMMARY:${title}`,
    `DESCRIPTION:${description.replace(/\n/g, '\\n')}`,
    `LOCATION:${location}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeFilename = title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
  link.download = `${safeFilename}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
