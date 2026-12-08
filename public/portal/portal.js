// Board portal: edit club info, board members and past events, then save.
"use strict";

const $ = (s) => document.querySelector(s);
let content = null;
let dirty = false;

// ---------- Helpers ----------
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== "list") el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

async function api(path, options = {}) {
  const res = await fetch(`/portal/api/${path}`, options);
  if (!res.ok) throw new Error((await res.text()) || res.statusText);
  return res.json();
}

function status(message, isError = false) {
  const el = $("#status");
  el.textContent = message;
  el.classList.toggle("error", isError);
}

function setDirty(value = true) {
  dirty = value;
  $("#save").disabled = !value;
  $("#savebar").classList.toggle("dirty", value);
  $("#dirty").textContent = value ? "You have unsaved changes" : "All changes saved";
}

let fieldId = 0;
function field(label, obj, key, { type = "text", help, rows = 4, list, placeholder } = {}) {
  const id = `f${++fieldId}`;
  const props = { id, value: obj[key] ?? "" };
  if (placeholder) props.placeholder = placeholder;
  if (list) props.list = list;
  const input = type === "textarea" ? h("textarea", { rows, ...props }) : h("input", { type, ...props });
  input.addEventListener("input", () => { obj[key] = input.value; setDirty(); });
  return h("div", { class: "field" }, h("label", { for: id }, label), input, help && h("small", {}, help));
}

function checkbox(label, obj, key) {
  const input = h("input", { type: "checkbox", checked: !!obj[key] });
  input.addEventListener("change", () => { obj[key] = input.checked; setDirty(); });
  return h("label", { class: "check" }, input, label);
}

// A list of items with move up, move down and remove buttons.
function listEditor(arr, renderItem, makeNew, addLabel) {
  const box = h("div", { class: "list" });
  const move = (i, d) => { arr.splice(i + d, 0, arr.splice(i, 1)[0]); setDirty(); draw(); };
  const draw = () => box.replaceChildren(
    ...arr.map((item, i) => h("div", { class: "item" },
      renderItem(item),
      h("div", { class: "item-actions" },
        h("button", { type: "button", class: "btn-small", disabled: i === 0, onclick: () => move(i, -1) }, "↑ Move up"),
        h("button", { type: "button", class: "btn-small", disabled: i === arr.length - 1, onclick: () => move(i, 1) }, "↓ Move down"),
        h("button", { type: "button", class: "btn-small danger", onclick: () => {
          if (confirm("Remove this item? You can undo by not saving, or later from History.")) { arr.splice(i, 1); setDirty(); draw(); }
        } }, "Remove")))),
    h("button", { type: "button", class: "btn btn-ghost", onclick: () => { arr.push(makeNew()); setDirty(); draw(); } }, addLabel));
  draw();
  return box;
}

// ---------- Photos ----------
async function resizeImage(file, max) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = h("canvas", { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
}

async function upload(file, max) {
  status(`Uploading ${file.name}…`);
  try {
    const blob = await resizeImage(file, max);
    const { key } = await api("upload", { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob });
    status("Photo uploaded. Remember to save your changes.");
    return key;
  } catch (e) {
    status(`Could not upload ${file.name}. Try a JPEG or PNG image. (${e.message})`, true);
    return null;
  }
}

const fileButton = (label, multiple, onFiles) => h("label", { class: "btn-small" }, label,
  h("input", { type: "file", accept: "image/*", multiple, hidden: true, onchange: (e) => { onFiles([...e.target.files]); e.target.value = ""; } }));

function photoField(member) {
  const box = h("div", { class: "photo-field" });
  const draw = () => box.replaceChildren(
    member.photo ? h("img", { src: `/photos/${member.photo}`, alt: "" }) : h("div", { class: "photo-empty" }, "No photo"),
    fileButton(member.photo ? "Replace photo" : "Upload photo", false, async ([file]) => {
      const key = await upload(file, 900);
      if (key) { member.photo = key; setDirty(); draw(); }
    }),
    member.photo && h("button", { type: "button", class: "btn-small danger", onclick: () => { member.photo = ""; setDirty(); draw(); } }, "Remove photo"));
  draw();
  return box;
}

function photosField(ev) {
  ev.photos ||= [];
  const box = h("div");
  const draw = () => box.replaceChildren(
    h("div", { class: "field" }, h("label", {}, "Photos"), h("small", {}, "The first photo is the cover. Photos are resized automatically.")),
    h("div", { class: "thumbs" }, ...ev.photos.map((key, i) => h("figure", {},
      h("img", { src: `/photos/${key}`, alt: "" }),
      i === 0 ? h("figcaption", {}, "Cover") : h("button", { type: "button", class: "btn-small", onclick: () => { ev.photos.unshift(ev.photos.splice(i, 1)[0]); setDirty(); draw(); } }, "Make cover"),
      h("button", { type: "button", class: "btn-small danger", onclick: () => { ev.photos.splice(i, 1); setDirty(); draw(); } }, "Remove")))),
    fileButton("Add photos", true, async (files) => {
      for (const file of files) {
        const key = await upload(file, 1600);
        if (key) { ev.photos.push(key); setDirty(); draw(); }
      }
    }));
  draw();
  return box;
}

// ---------- Tabs ----------
// Edits a list of strings in a textarea, one per line.
const linesProxy = (obj, key) => ({
  get text() { return (obj[key] || []).join("\n"); },
  set text(v) { obj[key] = v.split("\n").map((s) => s.trim()).filter(Boolean); },
});

function renderClub() {
  const c = content.club;
  c.whatWeDo ||= [];
  c.stats ||= [];
  $("#tab-club").replaceChildren(
    h("h2", {}, "Club info"),
    h("p", { class: "muted" }, "Text shown across the site. Leave a field empty to use the site’s standard wording."),
    h("h3", {}, "Name"),
    h("div", { class: "grid-2" },
      field("Club name", c, "name"),
      field("Short name", c, "shortName", { help: "Used in page titles, e.g. CIFS" })),
    field("Affiliation line", c, "affiliation", { help: "Shown on the About page and in the footer" }),
    h("h3", {}, "Home page"),
    field("Headline", c, "headline", { help: "The large line at the top of the home page. Keep it to one short sentence." }),
    field("Introduction", c, "tagline", { type: "textarea", rows: 2, help: "One or two sentences under the headline" }),
    field("Focus areas", linesProxy(c, "focusAreas"), "text", { type: "textarea", rows: 4, help: "One per line, e.g. Hedge funds. Shown on the home and About pages." }),
    h("h3", {}, "Key figures (optional)"),
    h("p", { class: "muted" }, "Large numbers shown under the home page headline, such as members or events a year. Only use figures the club can stand behind. Leave empty to hide the row."),
    listEditor(c.stats, (s) => h("div", { class: "grid-2" },
      field("Figure", s, "value", { placeholder: "e.g. 500+" }),
      field("Label", s, "label", { placeholder: "e.g. Members" })),
    () => ({ value: "", label: "" }), "+ Add figure"),
    h("h3", {}, "Mission and about"),
    field("Mission statement", c, "mission", { type: "textarea" }),
    field("About the society", c, "about", { type: "textarea", help: "A further paragraph for the About page" }),
    field("Membership benefits", c, "benefits", { type: "textarea", help: "Shown on the home, About and Get Involved pages" }),
    h("h3", {}, "What we do"),
    listEditor(c.whatWeDo, (item) => h("div", {},
      field("Title", item, "title"),
      field("Description", item, "text", { type: "textarea", rows: 3 })),
    () => ({ title: "", text: "" }), "+ Add item"),
    h("h3", {}, "Where our members have worked"),
    field("Firms", linesProxy(c, "firms"), "text", { type: "textarea", rows: 8, help: "One firm per line. Only list firms where a board member or alumnus actually worked. The section stays hidden while this is empty." }),
    h("h3", {}, "Team page"),
    field("Introduction", c, "teamIntro", { type: "textarea", rows: 3 }),
    h("h3", {}, "Contact and links"),
    field("Email", c, "email", { type: "email" }),
    h("div", { class: "grid-2" },
      field("Instagram URL", c, "instagram", { type: "url", placeholder: "https://www.instagram.com/…" }),
      field("LinkedIn URL", c, "linkedin", { type: "url", placeholder: "https://www.linkedin.com/company/…" })),
    field("SPS Engage URL", c, "engage", { type: "url", help: "Where students join the club; used by the “Join on SPS Engage” buttons" }),
    h("h3", {}, "Events"),
    field("Google Calendar ID", c, "calendarId", {
      help: "In Google Calendar: Settings → select the club calendar → Integrate calendar → Calendar ID. The calendar must be public (Access permissions → Make available to public). A public .ics link from another calendar app also works.",
    }),
    field("Academic year for undated events", c, "period", { placeholder: "e.g. 2025–26", help: "Shown instead of a date for past events without one" }));
}

function renderPositions() {
  content.positions ||= [];
  $("#tab-positions").replaceChildren(
    h("h2", {}, "Open positions"),
    h("p", { class: "muted" }, "Roles students can apply for, shown on the Get Involved page. Each Apply button opens the link you give, such as a Google Form. A position disappears from the site automatically after its deadline, or when you untick “Open”."),
    listEditor(content.positions, (p) => h("div", {},
      h("div", { class: "grid-2" },
        field("Position title", p, "title", { placeholder: "e.g. Director of Events" }),
        field("Team", p, "team", { placeholder: "e.g. Events" })),
      field("Description", p, "description", { type: "textarea", rows: 4, help: "What the role involves and who should apply" }),
      h("div", { class: "grid-2" },
        field("Application link", p, "link", { type: "url", placeholder: "https://forms.gle/…" }),
        field("Deadline (optional)", p, "deadline", { type: "date" })),
      checkbox("Open: show this position on the site", p, "open")),
    () => ({ title: "", team: "", description: "", link: "", deadline: "", open: true }), "+ Add position"));
}

// Newsletter sign-ups. These are saved as they arrive, separately from the
// content above, so the Save button doesn't apply here.
let subscribers = [];
async function renderSubscribers() {
  const box = $("#tab-subscribers");
  box.replaceChildren(h("h2", {}, "Newsletter subscribers"),
    h("p", { class: "muted" }, "People who signed up on the site. Download the list as a CSV file to import into Mailchimp, Gmail or another mailing tool. Delete anyone who asks to be removed."),
    h("p", { class: "muted" }, "Loading…"));
  try {
    subscribers = await api("subscribers");
  } catch (e) {
    box.lastChild.replaceWith(h("p", { class: "status error" }, `Could not load subscribers: ${e.message}`));
    return;
  }
  const rowsEl = subscribers.map((s) => h("tr", {},
    h("td", {}, s.email), h("td", {}, s.name || ""), h("td", {}, s.status || ""), h("td", {}, s.school || ""),
    h("td", {}, s.createdAt ? new Date(s.createdAt).toLocaleDateString() : ""),
    h("td", {}, h("button", { type: "button", class: "btn-small danger", onclick: () => removeSubscriber(s.email) }, "Delete"))));
  box.lastChild.replaceWith(
    h("div", { class: "toolbar" },
      h("strong", {}, `${subscribers.length} subscriber${subscribers.length === 1 ? "" : "s"}`),
      h("button", { type: "button", class: "btn-small", disabled: !subscribers.length, onclick: downloadCsv }, "Download CSV")),
    subscribers.length
      ? h("div", { class: "table-wrap" }, h("table", { class: "subscribers" },
        h("thead", {}, h("tr", {}, ...["Email", "Name", "Status", "School", "Signed up", ""].map((t) => h("th", { scope: "col" }, t)))),
        h("tbody", {}, ...rowsEl)))
      : h("p", {}, "No sign-ups yet."));
}

async function removeSubscriber(email) {
  if (!confirm(`Delete ${email} from the newsletter list? This can’t be undone.`)) return;
  try {
    await api("subscribers", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
    status(`${email} was removed.`);
    renderSubscribers();
  } catch (e) {
    status(e.message, true);
  }
}

function downloadCsv() {
  const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [["Email", "Name", "Status", "School", "Signed up"].map(cell).join(",")]
    .concat(subscribers.map((s) => [s.email, s.name, s.status, s.school, s.createdAt].map(cell).join(",")));
  const blob = new Blob([lines.join("\r\n")], { type: "text/csv" });
  const a = h("a", { href: URL.createObjectURL(blob), download: `cifs-newsletter-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

function renderBoard() {
  const teams = [...new Set(content.board.map((m) => m.team).filter(Boolean))];
  $("#tab-board").replaceChildren(
    h("h2", {}, "Board members"),
    h("p", { class: "muted" }, "Members appear on the Team page in this order, grouped by team. When the board changes, update names, photos, roles and bios here, then save."),
    h("datalist", { id: "teams" }, ...teams.map((t) => h("option", { value: t }))),
    listEditor(content.board, (m) => h("div", { class: "member" },
      photoField(m),
      h("div", {},
        h("div", { class: "grid-2" },
          field("Name", m, "name"),
          field("Role", m, "role", { placeholder: "e.g. President" })),
        h("div", { class: "grid-2" },
          field("Team", m, "team", { list: "teams", help: "Members with the same team are grouped together" }),
          field("LinkedIn profile URL", m, "linkedin", { type: "url", placeholder: "https://www.linkedin.com/in/..." })),
        field("Bio", m, "bio", { type: "textarea", rows: 4 }))),
    () => ({ name: "", role: "", team: "", bio: "", photo: "", linkedin: "" }), "+ Add board member"));
}

function renderEvents() {
  $("#tab-events").replaceChildren(
    h("h2", {}, "Past events and highlights"),
    h("p", { class: "muted" }, "Upcoming events come from the club’s Google Calendar. After an event, add it here with photos and a short recap. Tick “Highlight” to feature it at the top of the past events on the Events page. The site lists events newest first."),
    listEditor(content.pastEvents, (ev) => h("div", {},
      h("div", { class: "grid-2" },
        field("Event name", ev, "title"),
        field("Date", ev, "date", { type: "date", help: "Leave empty if unknown; the academic year from Club info is shown instead" })),
      field("Location", ev, "location"),
      field("Recap", ev, "recap", { type: "textarea", rows: 4, help: "A few sentences: speakers, turnout, takeaways" }),
      checkbox("Highlight this event", ev, "highlight"),
      photosField(ev)),
    () => ({ title: "", date: "", location: "", recap: "", highlight: false, photos: [] }), "+ Add past event"));
}

async function renderHistory() {
  const box = $("#tab-history");
  box.replaceChildren(h("h2", {}, "History"),
    h("p", { class: "muted" }, "The last 10 saved versions. Restoring one replaces the current content; the current version is added to this list, so it can be restored too."));
  try {
    const versions = await api("history");
    box.append(versions.length ? h("ul", { class: "history" }, ...versions.map((v) => h("li", {},
      h("span", {}, v.updatedAt ? `${new Date(v.updatedAt).toLocaleString()}${v.updatedBy ? ` by ${v.updatedBy}` : ""}` : "Original placeholder content"),
      h("button", { type: "button", class: "btn-small", onclick: () => restore(v.key) }, "Restore"))))
      : h("p", {}, "No earlier versions yet. A version is added each time you save."));
  } catch (e) {
    box.append(h("p", { class: "status error" }, `Could not load history: ${e.message}`));
  }
}

async function restore(key) {
  if (dirty && !confirm("You have unsaved changes that will be lost. Continue?")) return;
  if (!confirm("Restore this version? It will go live on the site.")) return;
  try {
    await api("history", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
    await load();
    status("Version restored.");
    renderHistory();
  } catch (e) {
    status(e.message, true);
  }
}

function showTab(name) {
  document.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === name));
  document.querySelectorAll("[role=tabpanel]").forEach((p) => { p.hidden = p.id !== `tab-${name}`; });
  if (name === "history") renderHistory();
  if (name === "subscribers") renderSubscribers();
}

// ---------- Load and save ----------
async function load() {
  const data = await api("content");
  content = data.content;
  $("#user").textContent = data.user ? `Signed in as ${data.user}` : "";
  renderClub();
  renderBoard();
  renderEvents();
  renderPositions();
  setDirty(false);
  status("");
}

async function save() {
  $("#save").disabled = true;
  status("Saving…");
  try {
    const { meta } = await api("content", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(content) });
    content._meta = meta;
    setDirty(false);
    status("Saved. Changes appear on the site within about a minute.");
  } catch (e) {
    $("#save").disabled = false;
    status(e.message, true);
  }
}

document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
$("#save").addEventListener("click", save);
window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
load().catch((e) => status(`Could not load content: ${e.message}`, true));
