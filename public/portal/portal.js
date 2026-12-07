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
function renderClub() {
  const c = content.club;
  c.whatWeDo ||= [];
  c.firms ||= [];
  const firms = {
    get text() { return c.firms.join("\n"); },
    set text(v) { c.firms = v.split("\n").map((s) => s.trim()).filter(Boolean); },
  };
  $("#tab-club").replaceChildren(
    h("h2", {}, "Club info"),
    h("div", { class: "grid-2" },
      field("Club name", c, "name"),
      field("Short name", c, "shortName", { help: "Shown in the top-left corner, e.g. CIFS" })),
    field("Affiliation line", c, "affiliation", { help: "Shown on the home page and in the footer" }),
    field("Tagline", c, "tagline", { help: "One sentence under the club name on the home page" }),
    field("Mission statement", c, "mission", { type: "textarea" }),
    h("h3", {}, "What we do"),
    listEditor(c.whatWeDo, (item) => h("div", {},
      field("Title", item, "title"),
      field("Description", item, "text", { type: "textarea", rows: 3 })),
    () => ({ title: "", text: "" }), "+ Add item"),
    h("h3", {}, "Where our members have worked"),
    field("Firms", firms, "text", { type: "textarea", rows: 8, help: "One firm per line, in the order they should appear" }),
    h("h3", {}, "Team page"),
    field("Introduction", c, "teamIntro", { type: "textarea", rows: 3 }),
    h("h3", {}, "Contact"),
    field("Email", c, "email", { type: "email" }),
    h("div", { class: "grid-2" },
      field("Instagram URL", c, "instagram", { type: "url", placeholder: "https://www.instagram.com/..." }),
      field("LinkedIn URL", c, "linkedin", { type: "url", placeholder: "https://www.linkedin.com/company/..." })),
    h("h3", {}, "Calendar"),
    field("Google Calendar ID", c, "calendarId", {
      help: "In Google Calendar: Settings → select the club calendar → Integrate calendar → Calendar ID. The calendar must be public (Access permissions → Make available to public). A public .ics link from another calendar app also works.",
    }));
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
    h("p", { class: "muted" }, "Upcoming events come from the club's Google Calendar. After an event, add it here with photos and a short recap. Tick “Highlight” to feature it at the top of the past events on the Events page. The site lists events newest first."),
    listEditor(content.pastEvents, (ev) => h("div", {},
      h("div", { class: "grid-2" },
        field("Event name", ev, "title"),
        field("Date", ev, "date", { type: "date" })),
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
}

// ---------- Load and save ----------
async function load() {
  const data = await api("content");
  content = data.content;
  $("#user").textContent = data.user ? `Signed in as ${data.user}` : "";
  renderClub();
  renderBoard();
  renderEvents();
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
