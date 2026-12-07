import { getContent } from "../lib/content.js";
import { getUpcomingEvents } from "../lib/calendar.js";
import { eventsPage } from "../lib/pages.js";

export async function onRequestGet({ env }) {
  const content = await getContent(env);
  const upcoming = await getUpcomingEvents(content.club.calendarId);
  return new Response(eventsPage(content, upcoming), { headers: { "content-type": "text/html; charset=utf-8" } });
}
