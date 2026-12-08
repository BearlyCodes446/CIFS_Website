// Builds the public pages from the saved content: Home, About, Team, Events, Get involved.
import { TIME_ZONE, calendarLinks } from "./calendar.js";
import { STATUSES, SCHOOLS } from "./subscribers.js";

// ---------- Helpers ----------
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const url = (u = "") => (/^(https?:|mailto:|webcal:)/i.test(String(u).trim()) ? esc(String(u).trim()) : "");
const photo = (key) => (/^uploads\/[\w-]+\.(jpg|png|webp)$/.test(key || "") ? `/photos/${key}` : "");
const paras = (t = "", cls = "") => String(t).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  .map((p) => `<p${cls ? ` class="${cls}"` : ""}>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
const two = (n) => String(n).padStart(2, "0");
const fmt = (t, o) => new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, ...o }).format(t);
const fmtDay = (d, o) => (/^\d{4}-\d{2}-\d{2}$/.test(d || "")
  ? new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(`${d}T12:00:00Z`)) : "");
const todayNY = () => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
const LONG = { month: "long", day: "numeric", year: "numeric" };
const eventDate = (e, c, o = LONG) => esc(fmtDay(e.date, o) || e.period || c.period || "");
const sortPast = (events) => [...events].sort((a, b) => (b.date || "0").localeCompare(a.date || "0"));
const openPositions = (positions = []) => positions.filter((p) =>
  p.open !== false && p.title && (!p.deadline || p.deadline >= todayNY()));

export const html = (body) => new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } });

const ICON = {
  arrow: '<svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  out: '<svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  linkedin: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.6c0-1.3 0-3-1.9-3s-2.1 1.4-2.1 2.9V21H9z"/></svg>',
};
const arrowLink = (href, text, cls = "link") => `<a class="${cls}" href="${href}">${text} ${ICON.arrow}</a>`;

// ---------- Layout ----------
const NAV = [["/about", "About"], ["/team", "Team"], ["/events", "Events"], ["/get-involved", "Get involved"]];

function layout(content, { title, path, body, pageUrl, description }) {
  const c = content.club;
  const navLinks = NAV.map(([href, label]) =>
    `<a href="${href}"${href === path ? ' aria-current="page"' : ""}>${label}</a>`).join("");
  const pageTitle = title ? `${title} · ${c.name}` : `${c.name} · ${c.shortName}`;
  const desc = description || c.tagline;
  const origin = pageUrl ? pageUrl.origin : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pageTitle)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#FAF8F3">
<link rel="icon" href="/assets/cifs-favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preload" href="/fonts/eb-garamond-500.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/inter-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(c.name)}">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${origin}/assets/share.png">
<meta name="twitter:card" content="summary_large_image">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="brand" href="/"><img src="/assets/cifs-logo-horizontal-navy.svg" alt="${esc(c.name)} home" width="199" height="44"></a>
    <nav class="nav" aria-label="Main">${navLinks}<a class="btn btn-sm" href="#newsletter">Subscribe</a></nav>
    <details class="menu">
      <summary><span class="menu-label">Menu</span><span class="menu-icon" aria-hidden="true"></span></summary>
      <nav class="menu-panel" aria-label="Main">${navLinks}<a class="btn" href="#newsletter">Subscribe to the newsletter</a></nav>
    </details>
  </div>
</header>
<main id="main">
${body}
${newsletter(c, pageUrl)}
</main>
${footer(c)}
<script>document.querySelector(".menu").addEventListener("click", (e) => { if (e.target.closest("a")) e.currentTarget.open = false; });</script>
</body>
</html>`;
}

function footer(c) {
  const connect = [
    c.email && [`mailto:${c.email}`, "Email", c.email],
    c.instagram && [c.instagram, "Instagram"],
    c.linkedin && [c.linkedin, "LinkedIn"],
    c.engage && [c.engage, "SPS Engage"],
  ].filter((l) => l && url(l[0]));
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-top">
      <a class="footer-brand" href="/"><img src="/assets/cifs-logo-horizontal-white.svg" alt="${esc(c.name)} home" width="199" height="44" loading="lazy"></a>
      <nav class="footer-nav" aria-label="Footer">
        <div><p class="label">Society</p><ul>${NAV.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul></div>
        <div><p class="label">Connect</p><ul>${connect.map(([h, l]) => `<li><a href="${url(h)}">${l}</a></li>`).join("")}</ul></div>
      </nav>
    </div>
    <div class="footer-bottom">
      <p>${esc(c.affiliation)}</p>
      <p>&copy; ${new Date().getFullYear()} ${esc(c.name)} <span aria-hidden="true">·</span> <a href="/portal/">Board login</a></p>
    </div>
  </div>
</footer>`;
}

function newsletter(c, pageUrl) {
  const q = pageUrl?.searchParams;
  const error = q?.get("subscribe_error");
  const done = q?.get("subscribed") === "1";
  const opts = (list) => `<option value="">Select…</option>${list.map((o) => `<option>${esc(o)}</option>`).join("")}`;
  return `<section class="newsletter" id="newsletter" aria-labelledby="newsletter-title">
  <div class="wrap newsletter-grid">
    <div class="newsletter-copy">
      <p class="label">Newsletter</p>
      <h2 class="h2" id="newsletter-title">The CIFS newsletter</h2>
      <p class="muted">Event announcements, speaker sessions and recruiting news from the society. Open to all undergraduate and graduate students.</p>
    </div>
    ${done ? `<div class="notice" role="status"><p class="h3">You’re subscribed.</p><p class="muted">Thank you for signing up. Look out for the next issue in your inbox.</p></div>` : `
    <form class="newsletter-form" method="post" action="/api/subscribe">
      ${error === "busy" ? `<p class="form-error" role="alert">Too many sign-ups from this connection. Please try again in a minute.</p>` : ""}
      <div class="field field-wide">
        <label for="nl-email">Email address <span class="req" aria-hidden="true">*</span></label>
        <input id="nl-email" name="email" type="email" required autocomplete="email" spellcheck="false" placeholder="uni@columbia.edu"${error === "email" ? ' aria-invalid="true" aria-describedby="nl-email-error"' : ""}>
        ${error === "email" ? `<p class="form-error" id="nl-email-error" role="alert">Enter a valid email address, such as uni@columbia.edu.</p>` : ""}
      </div>
      <div class="field"><label for="nl-name">Name</label><input id="nl-name" name="name" autocomplete="name"></div>
      <div class="field"><label for="nl-status">Student status</label><select id="nl-status" name="status">${opts(STATUSES)}</select></div>
      <div class="field field-wide"><label for="nl-school">School</label><select id="nl-school" name="school">${opts(SCHOOLS)}</select></div>
      <div class="hp" aria-hidden="true"><label>Company <input name="company" tabindex="-1" autocomplete="off"></label></div>
      <div class="form-foot">
        <button class="btn" type="submit">Subscribe</button>
        <p class="fine">To unsubscribe, reply to any newsletter${c.email ? ` or email <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ""}.</p>
      </div>
    </form>`}
  </div>
</section>`;
}

// A numbered section: label on the left, content on the right.
function section({ num, label, title, body, id, cls = "" }) {
  return `<section class="section ${cls}"${id ? ` id="${id}"` : ""}>
  <div class="wrap section-grid">
    <p class="section-label"><span class="num">${two(num)}</span>${esc(label)}</p>
    <div class="section-main">${title ? `<h2 class="h2">${title}</h2>` : ""}${body}</div>
  </div>
</section>`;
}

const pageHead = (label, title, lead) => `<section class="page-head">
  <div class="wrap">
    <p class="label">${esc(label)}</p>
    <h1 class="h1">${title}</h1>
    ${lead ? `<p class="lead">${esc(lead)}</p>` : ""}
  </div>
</section>`;

// ---------- Shared blocks ----------
const rows = (items) => `<ol class="rows">${items.map((w, i) => `<li class="row">
  <span class="row-num">${two(i + 1)}</span><h3 class="h3">${esc(w.title)}</h3><p class="muted">${esc(w.text)}</p>
</li>`).join("")}</ol>`;

function upcomingRow(e) {
  const time = e.allDay ? "All day" : `${fmt(e.start, { hour: "numeric", minute: "2-digit" })}–${fmt(e.end, { hour: "numeric", minute: "2-digit" })}`;
  const desc = e.description.length > 240 ? `${e.description.slice(0, 237).trim()}…` : e.description;
  return `<li class="event-row">
  <time class="event-when" datetime="${new Date(e.start).toISOString()}"><span class="event-day">${fmt(e.start, { day: "numeric" })}</span><span>${fmt(e.start, { month: "short", year: "numeric" })}</span></time>
  <div class="event-what">
    <h3 class="h3">${esc(e.title)}</h3>
    <p class="meta">${fmt(e.start, { weekday: "long" })} · ${time}${e.location ? ` · ${esc(e.location)}` : ""}</p>
    ${paras(desc, "muted")}
    ${url(e.link) ? `<a class="link" href="${url(e.link)}">Details and RSVP ${ICON.arrow}</a>` : ""}
  </div>
</li>`;
}

function pastRow(e, c) {
  const extra = paras(e.recap, "muted") + gallery(e.photos, e.title);
  const head = `<span class="past-date">${eventDate(e, c, { month: "short", year: "numeric" })}</span><span class="past-title">${esc(e.title)}</span><span class="past-loc">${esc(e.location || "")}</span>`;
  return `<li>${extra ? `<details><summary>${head}<span class="past-toggle" aria-hidden="true"></span></summary><div class="past-body">${extra}</div></details>` : `<div class="past-row">${head}</div>`}</li>`;
}

const gallery = (photos = [], title = "", start = 1) => {
  const imgs = photos.map(photo).filter(Boolean);
  return imgs.length ? `<div class="gallery">${imgs.map((src, i) =>
    `<a href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="${esc(`Photo ${i + start} from ${title}`)}" loading="lazy" decoding="async" width="400" height="300"></a>`).join("")}</div>` : "";
};

function highlightCard(e, c) {
  const cover = photo(e.photos?.[0]);
  return `<article class="highlight">
  ${cover ? `<a class="highlight-img" href="${cover}" target="_blank" rel="noopener"><img src="${cover}" alt="${esc(`Photo from ${e.title}`)}" loading="lazy" decoding="async" width="800" height="533"></a>` : ""}
  <div class="highlight-body">
    <p class="meta">${eventDate(e, c)}${e.location ? ` · ${esc(e.location)}` : ""}</p>
    <h3 class="h3">${esc(e.title)}</h3>
    ${paras(e.recap, "muted")}
    ${e.photos?.length > 1 ? gallery(e.photos.slice(1), e.title, 2) : ""}
  </div>
</article>`;
}

function positionCard(p) {
  const meta = [p.team, p.deadline && `Apply by ${fmtDay(p.deadline, LONG)}`].filter(Boolean).map(esc).join(" · ");
  return `<li class="position">
  <div><h3 class="h3">${esc(p.title)}</h3>${meta ? `<p class="meta">${meta}</p>` : ""}${paras(p.description, "muted")}</div>
  ${url(p.link) ? `<a class="btn btn-ghost" href="${url(p.link)}" target="_blank" rel="noopener">Apply <span class="sr-only">for ${esc(p.title)}</span>${ICON.out}</a>` : ""}
</li>`;
}

// ---------- Pages ----------
export function homePage(content, upcoming, pageUrl) {
  const c = content.club;
  const past = sortPast(content.pastEvents);
  const cover = past.map((e) => photo(e.photos?.[0])).find(Boolean);
  const open = openPositions(content.positions);
  let n = 0;
  const body = `
<section class="hero">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="label">Columbia University <span aria-hidden="true">·</span> School of Professional Studies</p>
      <h1 class="display">${esc(c.headline)}</h1>
      <p class="lead">${esc(c.tagline)}</p>
      <div class="actions">
        <a class="btn" href="#newsletter">Subscribe to the newsletter</a>
        ${arrowLink("/get-involved", "Get involved", "btn btn-ghost")}
      </div>
      ${c.stats?.length ? `<dl class="hero-stats">${c.stats.filter((x) => x.value).map((x) =>
        `<div><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join("")}</dl>` : ""}
    </div>
    ${c.focusAreas?.length ? `<aside class="hero-aside" aria-labelledby="focus-title">
      <p class="label" id="focus-title">Focus areas</p>
      <ol class="focus">${c.focusAreas.map((f, i) => `<li><span class="num">${two(i + 1)}</span>${esc(f)}</li>`).join("")}</ol>
    </aside>` : ""}
  </div>
</section>
${cover ? `<div class="wrap hero-photo-wrap"><figure class="hero-photo"><img src="${cover}" alt="" width="1600" height="686" fetchpriority="high"></figure></div>` : ""}
${c.mission ? section({ num: ++n, label: "Mission", body: `<p class="statement">${esc(c.mission)}</p>${arrowLink("/about", "About the society")}` }) : ""}
${c.whatWeDo?.length ? section({ num: ++n, label: "What we do", title: "Built around access to the industry", body: rows(c.whatWeDo) }) : ""}
${section({
    num: ++n, label: "Events",
    title: upcoming?.length ? "Upcoming events" : "Recent events",
    body: upcoming?.length
      ? `<ul class="event-list">${upcoming.map(upcomingRow).join("")}</ul>${arrowLink("/events", "All events")}`
      : past.length
        ? `<ul class="past past-compact">${past.slice(0, 4).map((e) => pastRow({ ...e, recap: "", photos: [] }, c)).join("")}</ul>${arrowLink("/events", "Highlights and all past events")}`
        : `<p class="muted">New events are announced on Instagram and in the newsletter.</p>`,
  })}
${c.firms?.length ? section({ num: ++n, label: "Network", title: "Where our members have worked", body:
    `<p class="muted">Our board members and alumni have worked at firms including:</p><ul class="firms">${c.firms.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` }) : ""}
<section class="band">
  <div class="wrap band-grid">
    <div>
      <p class="label">Get involved</p>
      <h2 class="h2">Join the society</h2>
    </div>
    <div class="band-main">
      ${paras(c.benefits)}
      <div class="actions">
        ${arrowLink("/get-involved", open.length ? `See ${open.length} open position${open.length > 1 ? "s" : ""}` : "Ways to get involved", "btn btn-light")}
        ${url(c.engage) ? `<a class="btn btn-outline-light" href="${url(c.engage)}">Join on SPS Engage ${ICON.out}</a>` : ""}
      </div>
    </div>
  </div>
</section>`;
  return layout(content, { path: "/", body, pageUrl });
}

export function aboutPage(content, pageUrl) {
  const c = content.club;
  let n = 0;
  const body = `
${pageHead("About", "A platform for students passionate about finance", c.affiliation)}
${section({ num: ++n, label: "Mission", body: `<p class="statement">${esc(c.mission)}</p>${paras(c.about, "muted prose")}` })}
${c.focusAreas?.length ? section({ num: ++n, label: "Focus areas", title: "Our focus", body:
    `<ol class="focus focus-large">${c.focusAreas.map((f, i) => `<li><span class="num">${two(i + 1)}</span>${esc(f)}</li>`).join("")}</ol>` }) : ""}
${c.whatWeDo?.length ? section({ num: ++n, label: "What we do", title: "Built around access to the industry", body: rows(c.whatWeDo) }) : ""}
${section({ num: ++n, label: "Membership", title: "What members get", body:
    `${paras(c.benefits, "prose")}<div class="actions">${arrowLink("/get-involved", "Get involved", "btn")}${arrowLink("/team", "Meet the board", "btn btn-ghost")}</div>` })}`;
  return layout(content, { title: "About", path: "/about", body, pageUrl });
}

export function teamPage(content, pageUrl) {
  const c = content.club;
  const groups = new Map();
  for (const m of content.board.filter((m) => m.name?.trim())) {
    const team = m.team?.trim() || "Board";
    if (!groups.has(team)) groups.set(team, []);
    groups.get(team).push(m);
  }
  const person = (m) => `<article class="person">
  <div class="portrait">${photo(m.photo) ? `<img src="${photo(m.photo)}" alt="${esc(m.name)}" loading="lazy" decoding="async" width="600" height="750">` : `<span aria-hidden="true">${esc(initials(m.name))}</span>`}</div>
  <h3 class="h3">${esc(m.name)}</h3>
  ${m.role ? `<p class="role">${esc(m.role)}</p>` : ""}
  ${paras(m.bio, "muted")}
  ${url(m.linkedin) ? `<a class="person-link" href="${url(m.linkedin)}">${ICON.linkedin}<span>LinkedIn<span class="sr-only">: ${esc(m.name)}</span></span></a>` : ""}
</article>`;
  let n = 0;
  const body = `
${pageHead("Team", "The board", c.teamIntro)}
${groups.size ? [...groups].map(([team, people]) => section({ num: ++n, label: team, body: `<div class="people">${people.map(person).join("")}</div>` })).join("")
    : section({ num: 1, label: "Board", body: `<p class="statement">Board profiles are coming soon.</p><p class="muted">In the meantime, follow the society on ${url(c.instagram) ? `<a href="${url(c.instagram)}">Instagram</a>` : "Instagram"} and ${url(c.linkedin) ? `<a href="${url(c.linkedin)}">LinkedIn</a>` : "LinkedIn"}.</p>` })}`;
  return layout(content, { title: "Team", path: "/team", body, pageUrl });
}

export function eventsPage(content, upcoming, pageUrl) {
  const c = content.club;
  const links = calendarLinks(c.calendarId);
  const past = sortPast(content.pastEvents);
  const highlights = past.filter((e) => e.highlight);
  const rest = past.filter((e) => !e.highlight);
  let n = 0;
  const body = `
${pageHead("Events", "Fireside chats, panels and office visits", "Speaker events, office visits and recruiting sessions for students interested in investing and finance.")}
${section({ num: ++n, label: "Upcoming", title: "Upcoming events", body:
    (upcoming?.length ? `<ul class="event-list">${upcoming.map(upcomingRow).join("")}</ul>`
      : `<p class="muted">No upcoming events are posted yet. New events are announced on ${url(c.instagram) ? `<a href="${url(c.instagram)}">Instagram</a>` : "Instagram"} and in the <a href="#newsletter">newsletter</a>.</p>`)
    + (links ? `<p class="subscribe">Add the calendar: <a href="${url(links.google)}">Google Calendar</a> <span aria-hidden="true">·</span> <a href="${url(links.webcal)}">Apple or Outlook</a></p>` : "") })}
${highlights.length ? section({ num: ++n, label: "Highlights", title: "Highlights", body: `<div class="highlights">${highlights.map((e) => highlightCard(e, c)).join("")}</div>` }) : ""}
${rest.length ? section({ num: ++n, label: "Archive", title: highlights.length ? "More past events" : "Past events", body: `<ul class="past">${rest.map((e) => pastRow(e, c)).join("")}</ul>` }) : ""}`;
  return layout(content, { title: "Events", path: "/events", body, pageUrl });
}

export function getInvolvedPage(content, pageUrl) {
  const c = content.club;
  const open = openPositions(content.positions);
  let n = 0;
  const body = `
${pageHead("Get involved", "Join the society", "Become a member, apply for a role on the board, or subscribe to the newsletter.")}
${section({ num: ++n, label: "Membership", title: "Become a member", body:
    `${paras(c.benefits, "prose")}${url(c.engage) ? `<div class="actions"><a class="btn" href="${url(c.engage)}">Join on SPS Engage ${ICON.out}</a></div>` : ""}` })}
${section({ num: ++n, label: "Open positions", title: "Open positions", id: "positions", body: open.length
    ? `<ul class="positions">${open.map(positionCard).join("")}</ul>`
    : `<p class="muted">There are no open positions right now. Subscribe to the <a href="#newsletter">newsletter</a> to hear when applications open.</p>` })}
${section({ num: ++n, label: "Contact", title: "Get in touch", body:
    `<p class="muted">Questions about membership, events or partnerships are welcome.</p>
    <ul class="contact-list">
      ${c.email ? `<li><span class="label">Email</span><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>` : ""}
      ${url(c.instagram) ? `<li><span class="label">Instagram</span><a href="${url(c.instagram)}">@${esc(c.instagram.replace(/\/+$/, "").split("/").pop().split("?")[0])}</a></li>` : ""}
      ${url(c.linkedin) ? `<li><span class="label">LinkedIn</span><a href="${url(c.linkedin)}">${esc(c.name)}</a></li>` : ""}
    </ul>` })}`;
  return layout(content, { title: "Get involved", path: "/get-involved", body, pageUrl });
}
