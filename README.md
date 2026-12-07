# Columbia Investment and Finance Society website

A small, low-maintenance club website: Home, Team and Events pages, plus a
login-protected board portal for updating the site without touching code.

- No frameworks and no npm packages. Plain HTML, CSS and a little JavaScript.
- Hosted on Cloudflare Pages. Expected cost: about $10 a year for the domain.
- Works on phones, tablets and laptops.

---

## For board members: updating the site

| Task | Where |
|---|---|
| Add an upcoming event | The club's Google Calendar. It appears on the site within a few minutes. |
| Record a past event or highlight | Board portal → Past events. Add photos and a short recap; tick "Highlight" to feature it. |
| Board changes each year | Board portal → Board members. Update photos, names, roles, bios and LinkedIn links. |
| Mission, "What we do", firms, contact links | Board portal → Club info |
| Undo a mistake | Board portal → History. The last 10 saved versions can be restored. |
| Give or remove portal access | Cloudflare dashboard → Zero Trust → Access → Applications → board portal → Policies. Add or remove email addresses. |

The portal is at `/portal` (there is also a "Board login" link in the footer).
Sign in with an email address on the access list; Cloudflare emails a one-time code.
Changes appear on the site within about a minute of saving.

**Handing over to a new board:** the outgoing board adds the new board's email
addresses to the access list (above), and removes their own when ready.

---

## One-time setup (for whoever sets up hosting)

You need a free Cloudflare account and a GitHub account.

1. **Put this folder in a GitHub repository.**

2. **Create storage in Cloudflare.**
   - Storage & Databases → KV → *Create namespace*, named `cifs-content`.
     Copy its ID into `wrangler.toml` (replace `REPLACE_WITH_KV_NAMESPACE_ID`).
   - R2 → *Create bucket*, named `cifs-photos`. Cloudflare may ask for a card to
     enable R2; a club site stays well inside the free tier (10 GB).

3. **Create the Pages project.** Workers & Pages → *Create* → *Pages* →
   *Connect to Git* → choose the repository. Leave the build command empty and
   set the build output directory to `public`. The storage connections are read
   from `wrangler.toml`. Every push to GitHub redeploys the site automatically.

4. **Protect the portal with Cloudflare Access.** Zero Trust → Access →
   Applications → *Add an application* → *Self-hosted*.
   - Add the site's hostname (e.g. `yourdomain.org`) with path `portal`, and
     the same for `<project>.pages.dev`.
   - Add a policy: *Allow*, include the board members' emails. Login method:
     one-time PIN (email code).
   - Copy the application's **Audience (AUD) tag** into `ACCESS_AUD` in
     `wrangler.toml`, and your team domain (e.g.
     `https://yourclub.cloudflareaccess.com`) into `ACCESS_TEAM_DOMAIN`.
     Commit and push.

   The portal's server code checks every request's Access sign-in itself, so if
   Access is missing or misconfigured on any URL, the portal refuses to save
   anything rather than staying open.

5. **Add your domain.** Pages project → *Custom domains*. Buying the domain
   through Cloudflare Registrar keeps everything in one place.

6. **Connect the calendar.** In Google Calendar, open the club calendar's
   settings, make it public (*Access permissions → Make available to public*),
   copy the *Calendar ID* from *Integrate calendar*, and paste it into
   Board portal → Club info → Calendar.

7. **Check with SPS Student Life** that the club name, affiliation line and
   any logo follow Columbia's rules for student organizations.

---

## How it works

```
public/                 Files served as they are
  styles.css            All styling (site and portal)
  portal/index.html     Board portal page
  portal/portal.js      Portal forms, photo resizing, saving
  404.html, assets/     "Page not found" page, favicon
functions/              Server code (Cloudflare Pages Functions)
  index.js, team.js,    Build the Home, Team and Events pages from saved content
  events.js
  photos/               Serves uploaded photos
  portal/api/           Portal API: load and save content, upload photos, history
lib/                    Shared code used by functions/
  content.js            Storage of site content and its version history
  calendar.js           Reads the public Google Calendar for upcoming events
  pages.js              HTML templates for the public pages
  auth.js               Verifies the Cloudflare Access sign-in
  defaults.js           Placeholder content shown until the board first saves
```

- All text content is one JSON document in Cloudflare KV. Photos are in R2.
  Photos are resized in the browser before upload (about 100–300 KB each).
- If two people edit at once, the second save is refused with a message, so
  nobody silently overwrites someone else's changes.
- Repeating calendar events are supported for daily, weekly (including several
  weekdays), monthly-by-date and yearly repeats. Other repeat rules, such as
  "second Tuesday of each month", show only their first date; add those dates
  as separate events instead.
- Photos removed in the portal stay in storage so older versions can still be
  restored. At this size that never needs cleaning up.

## Local development

Requires Node.js 18 or newer.

```bash
cp .dev.vars.example .dev.vars
```

```bash
npx wrangler pages dev
```

Then open http://localhost:8788. `.dev.vars` turns off the portal sign-in
check for local testing only; it is ignored by Git and must never be set in
Cloudflare. Local content and photos are stored in `.wrangler/`.
