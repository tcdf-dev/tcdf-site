# TCDF website — admin guide

The website reads two tabs of one Google Sheet. Edit the Sheet and the site changes by itself, usually within 5 minutes (Google caches published sheets). No code needs to change.

**Everything in this Sheet is public.** Never put member names, phone numbers, claim details or internal discussion in it.

## One-time setup (Sheet)

1. Signed in as the TCDF Google account, create a new Google Sheet named **TCDF Website Data**.
2. Rename the first tab to `Tracker_Metrics`. Add a second tab named `Forum_Updates`.
3. Into each tab, paste the header row from `sheet-templates/` (or use File → Import → Upload → "Replace current sheet"):
   - `Tracker_Metrics`: `Total_Members | Total_Claimed_Amount | Last_Updated_Date`
   - `Forum_Updates`: `Date | Category | Title | Summary | Reference_Link`
4. File → Share → **Publish to web**. Under "Link", pick `Tracker_Metrics` and **Comma-separated values (.csv)**, then Publish. Copy the link.
5. Repeat step 4 for `Forum_Updates`. Copy that link too.
6. Put the two links in `js/config.js` as `METRICS_CSV` and `UPDATES_CSV` (the developer does this once).

Keep the Sheet's normal sharing set to **Restricted**. "Publish to web" only exposes the two tabs as read-only CSV.

## Updating the claims tracker

Edit row 2 of `Tracker_Metrics`:

| Column | What to enter | Example |
|---|---|---|
| Total_Members | Whole number | `128` |
| Total_Claimed_Amount | Number in rupees, no ₹ needed | `245000000` |
| Last_Updated_Date | Date, `YYYY-MM-DD` preferred | `2026-12-21` |

The site shows the amount in Indian format (₹24,50,00,000).

## Publishing an update

Add a new row anywhere in `Forum_Updates`. The site sorts by date, newest first.

| Column | Notes |
|---|---|
| Date | `YYYY-MM-DD` preferred (`21/12/2026` also works — day first) |
| Category | One of: `Regulatory Filing`, `Law Enforcement`, `Authority Response`, `Forum Notice` |
| Title | Short, factual headline |
| Summary | One or two factual sentences |
| Reference_Link | Optional. Must start with `https://` |

To remove an update, delete its row.

**Wording rules (from the Forum's editorial policy):** state documented facts only; no names of individuals; do not use words such as "scam", "fraud", "fraudster", "cheat", "ponzi" or "criminal"; no unverified allegations.

## One-time setup (verification form)

1. Signed in as the TCDF Google account, create a Google Form named **TCDF Depositor Verification**.
2. Paste the verification notice (from the website's Contact section) into the form description.
3. Add questions:
   - **Full Name** — Short answer — Required.
   - **Phone Number (WhatsApp-enabled)** — Short answer — Required — ⋮ → Response validation → Regular expression → Matches → `^\+?[0-9 ]{10,15}$`.
   - **Confirmation of Purchase (CoP) Document** — File upload — Allow only specific file types: **PDF** — max 1 file — Required.
4. Settings → Responses: leave "Collect email addresses" off unless wanted. File upload forces respondents to sign in to Google; that is expected.
5. Uploaded files go to a Drive folder that Google creates automatically, owned by the TCDF account. Do **not** share that folder; open Drive → the folder → Share and confirm "General access" is **Restricted**.
6. Send → link icon → copy → that is `FORM_URL`. Send → `<>` icon → copy the `src="…"` value → that is `FORM_EMBED_URL`. Both go in `js/config.js`.
