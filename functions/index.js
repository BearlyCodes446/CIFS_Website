import { getContent } from "../lib/content.js";
import { getUpcomingEvents } from "../lib/calendar.js";
import { homePage, html } from "../lib/pages.js";

export async function onRequestGet({ env, request }) {
  const content = await getContent(env);
  const upcoming = await getUpcomingEvents(content.club.calendarId, 3);
  return html(homePage(content, upcoming, new URL(request.url)));
}
