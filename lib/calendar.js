// Reads the club's public Google Calendar (or any public .ics link)
// and returns upcoming events for the Events and Home pages.
export const TIME_ZONE = "America/New_York";
const HORIZON_DAYS = 180;
const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

export function calendarLinks(calendarId) {
  const id = (calendarId || "").trim();
  if (!id) return null;
  const ics = /^https?:\/\//.test(id)
    ? id
    : `https://calendar.google.com/calendar/ical/${encodeURIComponent(id)}/public/basic.ics`;
  const webcal = ics.replace(/^https?:/, "webcal:");
  return { ics, webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` };
}

export async function getUpcomingEvents(calendarId, limit = 20) {
  const links = calendarLinks(calendarId);
  if (!links) return null;
  try {
    const res = await fetch(links.ics, { cf: { cacheTtl: 300, cacheEverything: true } });
    if (!res.ok) return null;
    return upcomingFromIcs(await res.text(), Date.now(), limit);
  } catch {
    return null;
  }
}

export function upcomingFromIcs(text, now, limit) {
  const events = parseIcs(text);
  // Single edited or cancelled occurrences of a repeating event replace the generated one.
  const replaced = new Set(events.filter((e) => e.recurrenceId).map((e) => `${e.uid}|${e.recurrenceId.time}`));
  const horizon = now + HORIZON_DAYS * 864e5;
  const out = [];
  for (const ev of events) {
    if (ev.status === "CANCELLED") continue;
    const duration = ev.end ? ev.end.time - ev.start.time : ev.start.allDay ? 864e5 : 0;
    for (const t of occurrences(ev, horizon)) {
      if (ev.rrule && replaced.has(`${ev.uid}|${t}`)) continue;
      if (t + duration < now) continue;
      out.push({
        title: ev.title || "Untitled event",
        location: ev.location || "",
        description: cleanText(ev.description),
        link: ev.url || (ev.description || "").match(/https?:\/\/[^\s<>"']+/)?.[0] || "",
        start: t,
        end: t + duration,
        allDay: ev.start.allDay,
      });
    }
  }
  return out.sort((a, b) => a.start - b.start).slice(0, limit);
}

export function parseIcs(text) {
  const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const events = [];
  let ev = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") ev = { exdates: [] };
    else if (line === "END:VEVENT") { if (ev?.start) events.push(ev); ev = null; }
    else if (ev) {
      const i = line.indexOf(":");
      if (i < 0) continue;
      const [name, ...params] = line.slice(0, i).split(";");
      const value = line.slice(i + 1);
      const tzid = params.find((p) => p.startsWith("TZID="))?.slice(5).replace(/"/g, "");
      switch (name) {
        case "UID": ev.uid = value; break;
        case "SUMMARY": ev.title = unescape(value); break;
        case "LOCATION": ev.location = unescape(value); break;
        case "DESCRIPTION": ev.description = unescape(value); break;
        case "URL": ev.url = value; break;
        case "STATUS": ev.status = value; break;
        case "DTSTART": ev.start = parseDate(value, tzid); break;
        case "DTEND": ev.end = parseDate(value, tzid); break;
        case "RECURRENCE-ID": ev.recurrenceId = parseDate(value, tzid); break;
        case "RRULE": ev.rrule = Object.fromEntries(value.split(";").map((kv) => kv.split("="))); break;
        case "EXDATE": ev.exdates.push(...value.split(",").map((v) => parseDate(v, tzid)?.time)); break;
      }
    }
  }
  return events;
}

// Supports daily, weekly (including several weekdays), monthly and yearly repeats.
// Any other rule shows only the first date.
function* occurrences(ev, horizon) {
  const r = ev.rrule;
  const s = ev.start;
  const days = r?.BYDAY?.split(",").map((d) => WEEKDAYS.indexOf(d));
  const supported = r && ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(r.FREQ) &&
    !r.BYMONTHDAY && !r.BYSETPOS && (!days || (r.FREQ === "WEEKLY" && !days.includes(-1)));
  if (!supported) { yield s.time; return; }
  const step = +r.INTERVAL || 1;
  const count = r.COUNT ? +r.COUNT : Infinity;
  const until = r.UNTIL ? parseDate(r.UNTIL, s.tz)?.time ?? Infinity : Infinity;
  const [y, mo, d, h, mi, sec] = s.wall;
  const startDay = (new Date(Date.UTC(y, mo - 1, d)).getUTCDay() + 6) % 7;
  let n = 0;
  for (let i = 0; i < 1000; i++) {
    const dates =
      r.FREQ === "DAILY" ? [[y, mo, d + i * step]] :
      r.FREQ === "WEEKLY" ? (days ? [...days].sort() : [startDay]).map((wd) => [y, mo, d + i * 7 * step - startDay + wd]) :
      r.FREQ === "MONTHLY" ? [[y, mo + i * step, d]] : [[y + i * step, mo, d]];
    for (const [yy, mm, dd] of dates) {
      const day = new Date(Date.UTC(yy, mm - 1, dd));
      if (r.FREQ !== "DAILY" && r.FREQ !== "WEEKLY" && day.getUTCDate() !== d) continue; // e.g. no Feb 31
      const t = toUtc([day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), h, mi, sec], s.tz);
      if (t < s.time) continue;
      if (t > until || n >= count || t > horizon) return;
      n++;
      if (!ev.exdates.includes(t)) yield t;
    }
  }
}

function parseDate(value, tzid) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(value || "");
  if (!m) return null;
  const allDay = m[4] === undefined;
  const wall = [+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)];
  const tz = m[7] ? "UTC" : allDay ? TIME_ZONE : tzid || TIME_ZONE;
  return { wall, allDay, tz, time: toUtc(wall, tz) };
}

// Converts a wall-clock time in a time zone to a UTC timestamp.
function toUtc([y, mo, d, h, mi, s], tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  let t = guess - offset(guess, tz);
  const second = offset(t, tz);
  return guess - second;
}

function offset(t, tz) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric",
    }).formatToParts(t).map((x) => [x.type, x.value]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t;
  } catch {
    return 0;
  }
}

const unescape = (v) => v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");

function cleanText(s = "") {
  return s.replace(/<br\s*\/?>|<\/p>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/https?:\/\/[^\s<>"']+/g, "").replace(/^[^\n:]{0,40}:[ \t]*$/gm, "") // drop labels left without their link
    .replace(/\n{3,}/g, "\n\n").trim();
}
