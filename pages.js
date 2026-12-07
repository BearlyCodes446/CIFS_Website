// Builds the public pages (Home, Team, Events) from the saved content.
import { TIME_ZONE, calendarLinks } from "./calendar.js";

const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const url = (u = "") => (/^(https?:|mailto:|webcal:)/i.test(u.trim()) ? esc(u.trim()) : "");
const photo = (key) => (/^uploads\/[\w-]+\.(jpg|png|webp)$/.test(key || "") ? `/photos/${key}` : "");
const paras = (t = "") => t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
const fmt = (t, o) => new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, ...o }).format(t);
const fmtDay = (d, o) => (/^\d{4}-\d{2}-\d{2}$/.test(d || "")
  ? new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(`${d}T12:00:00Z`)) : "");

const icons = {
  email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.6c0-1.3 0-3-1.9-3s-2.1 1.4-2.1 2.9V21H9z"/></svg>',
};

function social(c) {
  const links = [
    c.email && [`mailto:${c.email}`, "email", `Email ${c.email}`],
    c.instagram && [c.instagram, "instagram", "Instagram"],
    c.linkedin && [c.linkedin, "linkedin", "LinkedIn"],
  ].filter((l) => l && url(l[0]));
  return links.map(([href, icon, label]) =>
    `<a href="${url(href)}" aria-label="${esc(label)}" title="${esc(label)}">${icons[icon]}</a>`).join("");
}

function layout(c, { title, path, body }) {
  const nav = [["/", "Home"], ["/team", "Team"], ["/events", "Events"]].map(([href, label]) =>
    `<a href="${href}"${href === path ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title ? `${esc(title)} | ` : ""}${esc(c.name)}</title>
<meta name="description" content="${esc(c.tagline)}">
<link rel="icon" href="/assets/favicon.svg">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="brand" href="/"><span class="brand-mark">${esc(c.shortName)}</span><span class="brand-name">${esc(c.name)}</span></a>
    <nav aria-label="Main">${nav}</nav>
  </div>
</header>
<main>${body}</main>
<footer class="site-footer">
  <div class="wrap footer-inner">
    <div>
      <p class="footer-name">${esc(c.name)}</p>
      <p>${esc(c.affiliation)}</p>
      ${c.email ? `<p><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></p>` : ""}
    </div>
    <div class="social">${social(c)}</div>
  </div>
  <div class="wrap footer-bottom">
    <span>&copy; ${new Date().getFullYear()} ${esc(c.name)}</span>
    <a href="/portal/">Board login</a>
  </div>
</footer>
</body>
</html>`;
}

function upcomingEvent(e) {
  const time = e.allDay ? "All day" : `${fmt(e.start, { hour: "numeric", minute: "2-digit" })} – ${fmt(e.end, { hour: "numeric", minute: "2-digit" })}`;
  const desc = e.description.length > 280 ? `${e.description.slice(0, 277).trim()}…` : e.description;
  return `<article class="event">
  <div class="event-date"><span>${fmt(e.start, { month: "short" })}</span><strong>${fmt(e.start, { day: "numeric" })}</strong></div>
  <div class="event-body">
    <h3>${esc(e.title)}</h3>
    <p class="meta">${fmt(e.start, { weekday: "long" })} · ${time}${e.location ? ` · ${esc(e.location)}` : ""}</p>
    ${paras(desc)}
    ${url(e.link) ? `<a class="text-link" href="${url(e.link)}">Details and RSVP &rarr;</a>` : ""}
  </div>
</article>`;
}

function gallery(photos) {
  return photos.map(photo).filter(Boolean).map((src) =>
    `<a href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="" loading="lazy" decoding="async"></a>`).join("");
}

export function homePage(content, upcoming) {
  const c = content.club;
  const next = upcoming?.[0];
  const body = `
<section class="hero">
  <div class="wrap">
    <p class="eyebrow">${esc(c.affiliation)}</p>
    <h1>${esc(c.name)}</h1>
    <p class="lead">${esc(c.tagline)}</p>
    <div class="actions">
      <a class="btn btn-light" href="/events">Upcoming events</a>
      <a class="btn btn-outline" href="/team">Meet the team</a>
    </div>
  </div>
</section>
${c.mission ? `<section class="section"><div class="wrap narrow">
  <p class="label">Our mission</p>
  <p class="mission">${esc(c.mission)}</p>
</div></section>` : ""}
${c.whatWeDo?.length ? `<section class="section soft"><div class="wrap">
  <h2>What we do</h2>
  <div class="cards">${c.whatWeDo.map((w) => `<article class="card"><h3>${esc(w.title)}</h3>${paras(w.text)}</article>`).join("")}</div>
</div></section>` : ""}
${next ? `<section class="section"><div class="wrap">
  <div class="section-head"><h2>Next event</h2><a class="text-link" href="/events">All events &rarr;</a></div>
  ${upcomingEvent(next)}
</div></section>` : ""}
${c.firms?.length ? `<section class="section${next ? " soft" : ""}"><div class="wrap">
  <h2>Where our members have worked</h2>
  <p class="intro">Our board members and alumni have worked at firms including:</p>
  <ul class="firms">${c.firms.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
</div></section>` : ""}
<section class="cta"><div class="wrap">
  <h2>Get involved</h2>
  <p>Follow us for recruiting events and announcements, or reach out by email.</p>
  <div class="social social-lg">${social(c)}</div>
</div></section>`;
  return layout(c, { path: "/", body });
}

export function teamPage(content) {
  const c = content.club;
  const groups = new Map();
  for (const m of content.board) {
    const team = m.team?.trim() || "Board";
    if (!groups.has(team)) groups.set(team, []);
    groups.get(team).push(m);
  }
  const person = (m) => `<article class="person">
  <div class="photo">${photo(m.photo) ? `<img src="${photo(m.photo)}" alt="${esc(m.name)}" loading="lazy" decoding="async">` : `<span>${esc(initials(m.name))}</span>`}</div>
  <h3>${esc(m.name)}</h3>
  ${m.role ? `<p class="role">${esc(m.role)}</p>` : ""}
  ${paras(m.bio)}
  ${url(m.linkedin) ? `<a class="person-link" href="${url(m.linkedin)}" aria-label="${esc(m.name)} on LinkedIn">${icons.linkedin} LinkedIn</a>` : ""}
</article>`;
  const body = `
<section class="page-head"><div class="wrap">
  <h1>Our team</h1>
  ${c.teamIntro ? `<p class="lead">${esc(c.teamIntro)}</p>` : ""}
</div></section>
<section class="section"><div class="wrap">
  ${groups.size ? [...groups].map(([team, people]) => `<h2 class="group-title">${esc(team)}</h2>
  <div class="people">${people.map(person).join("")}</div>`).join("") : "<p>Our team will be announced soon.</p>"}
</div></section>`;
  return layout(c, { title: "Team", path: "/team", body });
}

export function eventsPage(content, upcoming) {
  const c = content.club;
  const links = calendarLinks(c.calendarId);
  const past = [...content.pastEvents].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const highlights = past.filter((e) => e.highlight);
  const rest = past.filter((e) => !e.highlight);
  const highlight = (e) => {
    const cover = photo(e.photos?.[0]);
    return `<article class="highlight">
  ${cover ? `<a class="cover" href="${cover}" target="_blank" rel="noopener"><img src="${cover}" alt="" loading="lazy" decoding="async"></a>` : ""}
  <div class="highlight-body">
    <p class="meta">${fmtDay(e.date, { month: "long", day: "numeric", year: "numeric" })}${e.location ? ` · ${esc(e.location)}` : ""}</p>
    <h3>${esc(e.title)}</h3>
    ${paras(e.recap)}
    ${e.photos?.length > 1 ? `<div class="gallery">${gallery(e.photos.slice(1))}</div>` : ""}
  </div>
</article>`;
  };
  const pastItem = (e) => {
    const head = `<span class="past-date">${fmtDay(e.date, { month: "short", year: "numeric" })}</span><span class="past-title">${esc(e.title)}</span>${e.location ? `<span class="past-loc">${esc(e.location)}</span>` : ""}`;
    const extra = paras(e.recap) + (e.photos?.length ? `<div class="gallery">${gallery(e.photos)}</div>` : "");
    return `<li>${extra ? `<details><summary>${head}</summary><div class="past-body">${extra}</div></details>` : `<div class="past-row">${head}</div>`}</li>`;
  };
  const body = `
<section class="page-head"><div class="wrap">
  <h1>Events</h1>
  <p class="lead">Recruiting events, speakers and socials for SPS students interested in investing and finance.</p>
</div></section>
<section class="section"><div class="wrap">
  <div class="section-head">
    <h2>Upcoming events</h2>
    ${links ? `<p class="subscribe">Add to your calendar: <a href="${url(links.google)}">Google</a> · <a href="${url(links.webcal)}">Apple / Outlook</a></p>` : ""}
  </div>
  ${upcoming?.length ? `<div class="events">${upcoming.map(upcomingEvent).join("")}</div>`
    : `<p class="empty">No upcoming events are posted yet. Follow us on Instagram and LinkedIn for announcements.</p>`}
</div></section>
${highlights.length ? `<section class="section soft"><div class="wrap">
  <h2>Highlights</h2>
  <div class="highlights">${highlights.map(highlight).join("")}</div>
</div></section>` : ""}
${rest.length ? `<section class="section"><div class="wrap">
  <h2>${highlights.length ? "More past events" : "Past events"}</h2>
  <ul class="past">${rest.map(pastItem).join("")}</ul>
</div></section>` : ""}`;
  return layout(c, { title: "Events", path: "/events", body });
}
