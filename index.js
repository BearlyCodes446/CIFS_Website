import { getContent } from "../lib/content.js";
import { getUpcomingEvents } from "../lib/calendar.js";
import { homePage } from "../lib/pages.js";

export async function onRequestGet({ env }) {
  const content = await getContent(env);
  const upcoming = await getUpcomingEvents(content.club.calendarId, 1);
  return new Response(homePage(content, upcoming), { headers: { "content-type": "text/html; charset=utf-8" } });
}
