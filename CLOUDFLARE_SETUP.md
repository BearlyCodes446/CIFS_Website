# Cloudflare setup runbook: CIFS website

Step-by-step instructions to put the Columbia Investment and Finance Society
website online on Cloudflare, from creating the account to a working board
portal. Written so another person or agent can follow it without extra context.

- **Repository:** https://github.com/BearlyCodes446/CIFS_Website (branch `main`)
- **Result:** the site live at `https://cifs-website.pages.dev`, with a
  login-protected board portal at `/portal`
- **Cost:** free on Cloudflare's free tiers. R2 (photo storage) still needs a
  card on file. A custom domain is optional, about $10 a year.
- **Time:** 30–45 minutes

---

## 0. Before you start

### What the site uses

| Cloudflare product | Purpose | Name to use |
|---|---|---|
| Pages | Hosts the site and runs its server code (`functions/`) | `cifs-website` |
| Workers KV | Stores text content (club info, board, past events) | `cifs-content` |
| R2 | Stores uploaded photos | `cifs-photos` |
| Zero Trust Access | Login for the board portal (`/portal`) | `CIFS board portal` |

The names in the right column match `wrangler.toml` in the repository. Use them
exactly.

### Steps only the human owner can do

An agent must stop and hand these to the human. An agent must never enter,
store or ask for the human's password, card details or verification codes in
chat:

- Choose the account email and password, and verify the email (Step 1)
- Set up two-factor authentication (Step 1)
- Enter a payment card for R2 (Step 3)
- Approve Cloudflare's access to the GitHub repository (Step 5)
- Decide which board members' emails get portal access (Step 6)

### Values to collect

Record these as you go. None of them is a secret. They end up in `wrangler.toml`
in the repository, which is expected.

| Value | Found in | Example format | Used in |
|---|---|---|---|
| KV namespace ID | Step 2 | `0f2ac74b498b48028cb68387c421e279` (32 hex characters) | `wrangler.toml` → `[[kv_namespaces]]` `id` |
| Pages URL | Step 5 | `https://cifs-website.pages.dev` | Steps 6 and 8 |
| Zero Trust team domain | Step 6 | `https://cifs.cloudflareaccess.com` | `wrangler.toml` → `ACCESS_TEAM_DOMAIN` |
| Access Application Audience (AUD) tag | Step 6 | 64 hex characters | `wrangler.toml` → `ACCESS_AUD` |

### General notes

- Cloudflare renames dashboard menus from time to time. If a label below doesn't
  match, use the search bar at the top of the dashboard (for example, search
  "KV" or "R2"), or check https://developers.cloudflare.com.
- Do not change any code other than the three values in `wrangler.toml`.

---

## 1. Create the Cloudflare account (human)

1. Go to https://dash.cloudflare.com/sign-up.
2. Enter an email address and password, then select **Sign up**.
   - **Recommended:** use an email the club controls, such as a shared club
     Gmail, rather than a personal one. The account then passes from one board
     to the next without anyone losing access.
3. Open the verification email from Cloudflare and select the link to verify
   the address.
4. If the dashboard offers a setup flow (for example "Add a domain" or "Connect
   a domain"), skip it. A domain is optional and is covered in Step 9.
5. Turn on two-factor authentication: select the profile icon (top right) →
   **Profile** → **Authentication** → **Two-Factor Authentication**, and follow
   the prompts.
6. **Recommended for handover:** add a second board member as an administrator,
   so the club never depends on one person. Go to **Manage Account** →
   **Members** → **Invite**, enter their email, and choose the
   **Administrator** role.

**Check:** you can sign in at https://dash.cloudflare.com and see the account
home page.

---

## 2. Create the KV namespace (text content)

1. In the dashboard, go to **Storage & databases** → **KV** (sometimes shown as
   **Workers KV**).
2. Select **Create** (or **Create namespace**).
3. Enter the name `cifs-content` and select **Create**.
4. Find `cifs-content` in the list and copy its **ID**.

**Record:** the KV namespace ID.

---

## 3. Turn on R2 and create the photo bucket

1. Go to **Storage & databases** → **R2** → **Overview** (sometimes shown as
   **R2 Object Storage**).
2. If R2 isn't active yet, Cloudflare shows a checkout or **Purchase R2** flow.
   **The human completes this step,** adding a payment card when asked. R2
   includes a monthly free tier (10 GB of storage, 1 million write operations
   and 10 million read operations). A club website stays far below that, so
   nothing should be charged.
3. Select **Create bucket**.
4. Enter the name `cifs-photos`, leave the location as **Automatic** and the
   storage class as **Standard**, then select **Create bucket**.

Leave the bucket private. Do not turn on public access or `r2.dev` access: the
site serves photos through its own server code at `/photos/...`.

**Check:** `cifs-photos` appears in the R2 bucket list.

---

## 4. Put the KV namespace ID in `wrangler.toml`

Do this **before** Step 5. A deployment fails while the placeholder ID is still
in the file.

**Using the GitHub website:**

1. Open https://github.com/BearlyCodes446/CIFS_Website/blob/main/wrangler.toml.
2. Select the pencil icon (**Edit this file**).
3. Find this line:
   ```toml
   id = "REPLACE_WITH_KV_NAMESPACE_ID"
   ```
   Replace the placeholder with the ID from Step 2, keeping the quotes:
   ```toml
   id = "0f2ac74b498b48028cb68387c421e279"
   ```
4. Select **Commit changes…**. Enter the message `Add KV namespace ID`, choose
   **Commit directly to the main branch**, and select **Commit changes**.

**Using git instead:** edit the same line, commit, and push to `main`.

Leave `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` as placeholders for now; they're
filled in during Step 7. With the placeholders, the portal refuses all saves,
which is the safe default.

---

## 5. Create the Pages project and deploy

1. Go to **Workers & Pages** → **Create application** (or **Create**).
2. Choose the **Pages** option, then **Import an existing Git repository** (or
   **Connect to Git**).
3. Choose **GitHub** and connect it. **The human approves this step:**
   install or authorize the Cloudflare GitHub app for the `BearlyCodes446`
   account, and give it access to the **CIFS_Website** repository, either alone
   or as part of all repositories.
4. Select the **CIFS_Website** repository, then **Begin setup**.
5. Enter these build settings exactly:

   | Setting | Value |
   |---|---|
   | Project name | `cifs-website` |
   | Production branch | `main` |
   | Framework preset | **None** |
   | Build command | *(leave empty)* |
   | Build output directory | `public` |
   | Root directory | *(leave empty)* |
   | Environment variables | *(none; they come from `wrangler.toml`)* |

6. Select **Save and Deploy** and wait for the deployment to finish, usually
   under 2 minutes.

**Checks:**

- The deployment shows **Success**. If it failed, open the build log and see
  the Troubleshooting section.
- Open `https://cifs-website.pages.dev`, plus `/team` and `/events`. Each page
  loads with placeholder content.
- In the Pages project, go to **Settings** → **Bindings**. You should see
  `CONTENT` (KV namespace `cifs-content`) and `PHOTOS` (R2 bucket
  `cifs-photos`). They're listed as managed by the configuration file, which is
  expected.
- Opening `/portal/` should show the portal with the error "Not signed in". This
  is correct until Steps 6 and 7 are done.

**Record:** the Pages URL. If `cifs-website` was taken, Cloudflare adds a suffix,
so use the URL it actually shows.

---

## 6. Set up the board login (Cloudflare Zero Trust Access)

### 6a. Turn on Zero Trust

1. In the dashboard, select **Zero Trust**. It may be listed as
   **Cloudflare One**.
2. If this is the first visit, Cloudflare asks for a **team name**. Enter a
   short name such as `cifs`. This becomes the team domain
   `https://cifs.cloudflareaccess.com`.
3. Choose the **Free** plan (up to 50 users) and complete the checkout. It may
   ask to confirm the payment method from Step 3. The Free plan costs $0.

**Record:** the team domain, written as `https://<team-name>.cloudflareaccess.com`.
You can also find it under **Settings** → **Custom Pages** or **Team name and
domain**.

### 6b. Turn on email codes (one-time PIN)

New Zero Trust accounts sign people in with a Cloudflare account by default.
Board members won't have Cloudflare accounts, so turn on one-time codes sent by
email:

1. In Zero Trust, go to **Settings** → **Authentication**.
2. Under **Login methods**, select **Add new**.
3. Choose **One-time PIN**, then **Save**.

### 6c. Protect the portal

1. Go to **Access controls** → **Applications** (sometimes shown as **Access** →
   **Applications**).
2. Select **Add an application**, then **Self-hosted**.
3. Fill in the settings:

   | Setting | Value |
   |---|---|
   | Application name | `CIFS board portal` |
   | Session duration | `24 hours` (board members sign in again once a day) |
   | Public hostname: domain | `cifs-website.pages.dev` (or the Pages URL from Step 5, without `https://`) |
   | Public hostname: path | `portal` |

   The `portal` path covers `/portal` and everything under it, including the
   portal's server routes at `/portal/api/...`.

4. Under **Policies**, select **Add a policy** (or **Create new policy**):

   | Setting | Value |
   |---|---|
   | Policy name | `Board members` |
   | Action | **Allow** |
   | Include → Selector | **Emails** |
   | Include → Value | Each board member's email address, one at a time |

5. Under **Login methods** (or **Authentication**), make sure **One-time PIN**
   is selected. Turn off **Accept all available identity providers**, and leave
   One-time PIN as the only method, so nobody is asked for a Cloudflare account.
6. Leave the remaining settings at their defaults and select **Save** (or **Add
   application**).

### 6d. Copy the Application Audience (AUD) tag

1. In **Access controls** → **Applications**, find **CIFS board portal** and
   select **Edit** (or **Configure**).
2. Open **Additional settings** (or **Overview**) and copy the
   **Application Audience (AUD) Tag**.

**Record:** the AUD tag.

### 6e. Optional: protect preview deployments

Cloudflare also publishes each branch to a preview address such as
`<hash>.cifs-website.pages.dev`. You don't need to protect these: the portal's
server code checks every request's sign-in itself, so on an address without
Access the portal simply refuses to load or save content. To protect them
anyway, go to the Pages project → **Settings** → **General** and turn on the
**Access policy** for preview deployments, if the option is offered.

---

## 7. Put the login values in `wrangler.toml`

Edit `wrangler.toml` on `main` the same way as in Step 4. Replace the two
placeholders under `[vars]`:

```toml
[vars]
ACCESS_TEAM_DOMAIN = "https://cifs.cloudflareaccess.com"
ACCESS_AUD = "<the 64-character AUD tag from Step 6d>"
```

Rules:

- `ACCESS_TEAM_DOMAIN` starts with `https://` and has **no** slash at the end.
- `ACCESS_AUD` is the AUD tag exactly as copied, with no spaces.

Commit to `main` with the message `Add Cloudflare Access settings`. Cloudflare
redeploys automatically; wait for the new deployment to show **Success**.

---

## 8. Check that everything works

Use a private or incognito browser window for each check.

| # | Check | Expected result |
|---|---|---|
| 1 | Open `https://cifs-website.pages.dev` | Home page with placeholder content |
| 2 | Open `/portal/` | A Cloudflare Access sign-in page appears, **not** the portal |
| 3 | Enter an email that is **not** on the list | No code arrives and access is denied |
| 4 | Enter a board member's email, then the code from the email | The portal loads and shows "Signed in as <that email>" at the top |
| 5 | Portal → Club info → change the Tagline → **Save changes** | The status reads "Saved. Changes appear on the site within about a minute." |
| 6 | Reload the home page after about a minute | The new tagline appears |
| 7 | Portal → Board members → **Upload photo** on any member → **Save changes** | The photo appears in the portal and on `/team` |
| 8 | Portal → History | At least one earlier version is listed |
| 9 | In a new private window, open `https://cifs-website.pages.dev/portal/api/content` | A sign-in page or "Not signed in", **never** the site's content |

Change the tagline back afterwards, or restore it from History.

---

## 9. Optional: add a custom domain

1. Buy a domain. The simplest option is **Domain Registration** → **Register
   Domains** in the Cloudflare dashboard, which handles DNS automatically.
2. In the Pages project, go to **Custom domains** → **Set up a custom domain**,
   enter the domain (for example `yourclub.org`), and follow the prompts.
3. **Required:** add the domain to the Access application. Go to Zero Trust →
   **Access controls** → **Applications** → **CIFS board portal** → **Edit** →
   **Add public hostname**, enter the new domain with path `portal`, and save.
   Without this step, the portal on the custom domain can't sign anyone in.
4. Repeat check 2 from Step 8 using the custom domain.

The AUD tag doesn't change when a hostname is added, so `wrangler.toml` needs no
edit.

---

## 10. Connect the club's Google Calendar

1. In Google Calendar on a computer, open **Settings** (gear icon) and select
   the club calendar under **Settings for my calendars**.
2. Under **Access permissions for events**, tick **Make available to public**
   and confirm.
3. Under **Integrate calendar**, copy the **Calendar ID**. It looks like
   `abc123@group.calendar.google.com`.
4. In the board portal, go to **Club info** → **Calendar**, paste the ID into
   **Google Calendar ID**, and select **Save changes**.
5. Open `/events`. Upcoming events from the calendar appear within about 5
   minutes.

---

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| Deployment fails mentioning a KV namespace | The ID in `wrangler.toml` is wrong or still the placeholder | Copy the ID again (Step 2) and update `wrangler.toml` (Step 4) |
| Deployment fails mentioning an R2 bucket | The bucket name doesn't match | The bucket must be named exactly `cifs-photos` (Step 3) |
| R2 shows no **Create bucket** button | R2 hasn't been purchased yet | Complete the R2 checkout (Step 3, item 2) |
| `/portal/` opens with no sign-in page | The Access application doesn't cover this hostname | Check Step 6c: hostname and path `portal` must match exactly |
| The portal says "Not signed in" after signing in | `ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` is wrong, or the redeploy hasn't finished | Check both values (Step 7): the domain has no trailing slash and the AUD tag is complete. Wait for the deployment to show **Success**. |
| The sign-in page asks for a Cloudflare account | One-time PIN isn't turned on, or isn't selected for the application | Do Step 6b, then select One-time PIN in Step 6c, item 5 |
| No code arrives | The email isn't in the policy, or the code went to spam | Add the email in the policy (Step 6c, item 4) and check the spam folder |
| A photo won't upload | Not a JPEG/PNG/WebP image, or the R2 binding is missing | Try a JPEG. Check **Settings** → **Bindings** for `PHOTOS` (Step 5). |
| No upcoming events show | The calendar isn't public, or the ID is wrong | Do Step 10 again and wait 5 minutes |

---

## When you're done: report back

Send the site owner:

1. The live URL, plus the custom domain if one was added.
2. The status of each step from 1 to 10: done, skipped (with the reason), or
   blocked (with the exact error message).
3. The results of the Step 8 checks.
4. The board email addresses that have portal access.
5. A link to each commit made to `wrangler.toml`.

Do not include passwords, card details or sign-in codes in the report.
