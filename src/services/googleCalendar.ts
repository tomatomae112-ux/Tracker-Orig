import {
  GoogleCalendarItem,
  SessionRecord,
  UpcomingCalendarEvent,
} from '../types';
import { APP_TIME_ZONE, formatManilaOffsetIso } from '../utils/time';

export class CalendarApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'CalendarApiError';
    this.status = status;
  }
}

export async function fetchAllCalendars(accessToken: string): Promise<GoogleCalendarItem[]> {
  const response = await fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    let message = `Unable to load Google Calendars (${response.status}).`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore JSON parse failure
    }
    throw new CalendarApiError(message, response.status);
  }

  const data = await response.json();
  const items: GoogleCalendarItem[] = Array.isArray(data.items)
    ? data.items.map((item: Record<string, unknown>) => ({
        id: String(item.id ?? ''),
        summary: String(item.summaryOverride || item.summary || 'Untitled Calendar'),
        primary: Boolean(item.primary),
        accessRole: typeof item.accessRole === 'string' ? item.accessRole : undefined,
        backgroundColor:
          typeof item.backgroundColor === 'string' ? item.backgroundColor : undefined,
      }))
    : [];

  return items.sort((a, b) => {
    if (a.primary && !b.primary) return -1;
    if (!a.primary && b.primary) return 1;
    return a.summary.localeCompare(b.summary);
  });
}

export async function fetchEventsInRange(
  accessToken: string,
  calendars: GoogleCalendarItem[],
  timeMinIso: string,
  timeMaxIso: string,
  options?: {
    excludeEventIds?: Set<string>;
    maxResultsPerCal?: number;
  },
): Promise<UpcomingCalendarEvent[]> {
  const targetCalendars =
    calendars.length > 0
      ? calendars
      : [{ id: 'primary', summary: 'Primary calendar', primary: true, accessRole: 'owner' }];

  const allEvents: UpcomingCalendarEvent[] = [];
  const maxResults = String(options?.maxResultsPerCal ?? 250);

  await Promise.all(
    targetCalendars.map(async (cal) => {
      const params = new URLSearchParams({
        timeMin: timeMinIso,
        timeMax: timeMaxIso,
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults,
        timeZone: APP_TIME_ZONE,
      });

      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          cal.id,
        )}/events?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (!res.ok) {
        if (res.status === 401) {
          throw new CalendarApiError('Google sign-in expired.', 401);
        }
        return;
      }

      const data = await res.json();
      if (!Array.isArray(data.items)) return;

      const canEdit = cal.accessRole === 'owner' || cal.accessRole === 'writer';

      for (const raw of data.items as Array<Record<string, unknown>>) {
        const status = typeof raw.status === 'string' ? raw.status : '';
        if (status === 'cancelled') continue;

        const id = String(raw.id ?? '');
        if (!id) continue;

        if (options?.excludeEventIds?.has(id)) {
          continue;
        }

        const description = typeof raw.description === 'string' ? raw.description : '';
        const startObj = (raw.start || {}) as Record<string, unknown>;
        const endObj = (raw.end || {}) as Record<string, unknown>;
        const isAllDay = typeof startObj.date === 'string' && !startObj.dateTime;
        const rawStart = String(startObj.dateTime || startObj.date || '');
        const rawEnd = String(endObj.dateTime || endObj.date || rawStart);
        if (!rawStart) continue;

        const start = isAllDay ? rawStart : formatManilaOffsetIso(rawStart) || rawStart;
        const end = isAllDay ? rawEnd : formatManilaOffsetIso(rawEnd) || rawEnd;

        allEvents.push({
          id,
          calendarId: cal.id,
          calendarName: cal.summary,
          calendarColor: cal.backgroundColor,
          canEdit,
          summary: String(raw.summary || '(No title)'),
          description: description || undefined,
          start,
          end,
          isAllDay,
          htmlLink: typeof raw.htmlLink === 'string' ? raw.htmlLink : undefined,
        });
      }
    }),
  );

  return allEvents.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

export async function createCustomCalendarEvent(
  accessToken: string,
  calendarId: string,
  input: {
    summary: string;
    description?: string;
    startIso: string;
    endIso: string;
    isAllDay?: boolean;
  },
): Promise<{ eventId: string; htmlLink?: string }> {
  const timeZone = APP_TIME_ZONE;
  const startDateTime = input.isAllDay ? '' : formatManilaOffsetIso(input.startIso);
  const endDateTime = input.isAllDay ? '' : formatManilaOffsetIso(input.endIso);
  if (!input.isAllDay && (!startDateTime || !endDateTime)) {
    throw new CalendarApiError('Invalid event start or end time.', 400);
  }

  const eventBody: Record<string, unknown> = {
    summary: input.summary,
    start: input.isAllDay
      ? { date: input.startIso.slice(0, 10) }
      : { dateTime: startDateTime, timeZone },
    end: input.isAllDay
      ? { date: input.endIso.slice(0, 10) }
      : { dateTime: endDateTime, timeZone },
  };

  if (input.description && input.description.trim().length > 0) {
    eventBody.description = input.description.trim();
  }

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventBody),
    },
  );

  if (!res.ok) {
    let message = `Unable to create calendar event (${res.status}).`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) message = errBody.error.message;
    } catch {
      // ignore
    }
    throw new CalendarApiError(message, res.status);
  }

  const data = await res.json();
  return {
    eventId: String(data.id ?? ''),
    htmlLink: typeof data.htmlLink === 'string' ? data.htmlLink : undefined,
  };
}

export async function updateCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
  input: {
    summary?: string;
    description?: string | null;
    startIso?: string;
    endIso?: string;
    isAllDay?: boolean;
  },
): Promise<void> {
  const timeZone = APP_TIME_ZONE;
  const eventBody: Record<string, unknown> = {};

  if (input.summary !== undefined) {
    eventBody.summary = input.summary;
  }
  if (input.description !== undefined) {
    eventBody.description = input.description ?? '';
  }

  if (input.startIso !== undefined && input.endIso !== undefined) {
    if (input.isAllDay) {
      eventBody.start = { date: input.startIso.slice(0, 10) };
      eventBody.end = { date: input.endIso.slice(0, 10) };
    } else {
      const startDateTime = formatManilaOffsetIso(input.startIso);
      const endDateTime = formatManilaOffsetIso(input.endIso);
      if (!startDateTime || !endDateTime) {
        throw new CalendarApiError('Invalid event start or end time.', 400);
      }
      eventBody.start = { dateTime: startDateTime, timeZone };
      eventBody.end = { dateTime: endDateTime, timeZone };
    }
  }

  if (Object.keys(eventBody).length === 0) return;

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      calendarId,
    )}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventBody),
    },
  );

  if (!res.ok) {
    let message = `Unable to update calendar event (${res.status}).`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) message = errBody.error.message;
    } catch {
      // ignore
    }
    throw new CalendarApiError(message, res.status);
  }
}

export async function deleteCalendarEvent(
  accessToken: string,
  calendarId: string,
  eventId: string,
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      calendarId,
    )}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!res.ok) {
    let message = `Unable to delete calendar event (${res.status}).`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) message = errBody.error.message;
    } catch {
      // ignore
    }
    throw new CalendarApiError(message, res.status);
  }
}

export async function createCalendarEvent(
  accessToken: string,
  calendarId: string,
  session: SessionRecord,
): Promise<{ eventId: string; htmlLink?: string }> {
  const timeZone = APP_TIME_ZONE;
  const startDateTime = formatManilaOffsetIso(session.startTime);
  const endDateTime = formatManilaOffsetIso(session.endTime);

  const eventBody = {
    summary: session.taskTitle,
    start: {
      dateTime: startDateTime,
      timeZone,
    },
    end: {
      dateTime: endDateTime,
      timeZone,
    },
  };

  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventBody),
    },
  );

  if (!response.ok) {
    let message = `Google Calendar returned error ${response.status}.`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore JSON parse failure
    }
    throw new CalendarApiError(message, response.status);
  }

  const data = await response.json();
  return {
    eventId: String(data.id ?? ''),
    htmlLink: typeof data.htmlLink === 'string' ? data.htmlLink : undefined,
  };
}
